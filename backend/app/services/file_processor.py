import email
from email import policy
from email.parser import BytesParser
import hashlib
import io
import os
import re
import uuid
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from fastapi import UploadFile
from PIL import Image, UnidentifiedImageError
from pypdf import PdfReader

from app.config import Settings

ALLOWED_EXTENSIONS: Dict[str, str] = {
    ".png": "image",
    ".jpg": "image",
    ".jpeg": "image",
    ".webp": "image",
    ".pdf": "pdf",
    ".txt": "txt",
    ".eml": "eml",
    ".mp3": "audio",
    ".wav": "audio",
    ".ogg": "audio",
    ".m4a": "audio",
    ".aac": "audio",
    ".flac": "audio",
}

CANONICAL_MIME_BY_EXT: Dict[str, str] = {
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".pdf": "application/pdf",
    ".txt": "text/plain",
    ".eml": "message/rfc822",
    ".mp3": "audio/mpeg",
    ".wav": "audio/wav",
    ".ogg": "audio/ogg",
    ".m4a": "audio/mp4",
    ".aac": "audio/aac",
    ".flac": "audio/flac",
}

MAX_EXTRACTED_TEXT_CHARS = 50000


class FileValidationError(ValueError):
    """Raised when an uploaded file fails security, type, or size validation."""


@dataclass
class ProcessedEvidence:
    original_filename: str
    stored_filename: str
    mime_type: str
    file_extension: str
    file_size_bytes: int
    sha256_hash: str
    evidence_type: str
    extraction_status: str  # extracted, ready_for_multimodal, failed
    extracted_text: Optional[str]
    extraction_notes: Optional[str]
    extraction_metadata: Dict[str, Any]
    raw_bytes: bytes  # Kept in memory only during analysis request; never persisted to DB


def sanitize_filename(filename: Optional[str]) -> str:
    """Strip path traversal components and unsafe control characters from display filename."""
    base = os.path.basename(filename or "evidence")
    cleaned = re.sub(r"[\x00-\x1f\x7f<>:\"/\\|?*]+", "_", base).strip()
    return cleaned[:200] or "evidence"


def _decode_text_bytes(data: bytes) -> Tuple[str, str]:
    for encoding in ("utf-8", "utf-16", "latin-1"):
        try:
            text = data.decode(encoding)
            # Reject likely binary payloads masquerading as .txt
            if "\x00" in text and encoding != "utf-16":
                continue
            return text[:MAX_EXTRACTED_TEXT_CHARS], encoding
        except UnicodeDecodeError:
            continue
    return data.decode("utf-8", errors="replace")[:MAX_EXTRACTED_TEXT_CHARS], "utf-8-replace"


def _extract_pdf_text(data: bytes) -> Tuple[str, Dict[str, Any]]:
    reader = PdfReader(io.BytesIO(data))
    pages_text: List[str] = []
    for idx, page in enumerate(reader.pages[:50]):
        try:
            content = page.extract_text() or ""
            if content.strip():
                pages_text.append(f"--- Page {idx + 1} ---\n{content.strip()}")
        except Exception:
            pages_text.append(f"--- Page {idx + 1} ---\n[Unreadable page content]")
    full_text = "\n\n".join(pages_text)[:MAX_EXTRACTED_TEXT_CHARS]
    meta = {
        "page_count": len(reader.pages),
        "encrypted": bool(reader.is_encrypted),
    }
    return full_text, meta


def _extract_eml_content(data: bytes) -> Tuple[str, Dict[str, Any]]:
    msg = BytesParser(policy=policy.default).parsebytes(data)
    headers = {
        "from": str(msg.get("From", "")),
        "to": str(msg.get("To", "")),
        "subject": str(msg.get("Subject", "")),
        "date": str(msg.get("Date", "")),
        "reply_to": str(msg.get("Reply-To", "")),
        "return_path": str(msg.get("Return-Path", "")),
        "authentication_results": str(msg.get("Authentication-Results", "")),
        "received_spf": str(msg.get("Received-SPF", "")),
    }
    # Filter empty headers for cleaner metadata
    clean_headers = {k: v for k, v in headers.items() if v}

    body_parts: List[str] = []
    attachments: List[str] = []

    if msg.is_multipart():
        for part in msg.walk():
            disposition = str(part.get_content_disposition() or "")
            ctype = part.get_content_type()
            fname = part.get_filename()
            if fname:
                attachments.append(sanitize_filename(fname))
            if disposition == "attachment":
                continue
            if ctype == "text/plain":
                try:
                    body_parts.append(part.get_content())
                except Exception:
                    payload = part.get_payload(decode=True)
                    if payload:
                        decoded, _ = _decode_text_bytes(payload)
                        body_parts.append(decoded)
            elif ctype == "text/html" and not body_parts:
                try:
                    html_text = part.get_content()
                    stripped = re.sub(r"<[^>]+>", " ", html_text)
                    stripped = re.sub(r"\s+", " ", stripped).strip()
                    if stripped:
                        body_parts.append(f"[Extracted HTML Body Text]\n{stripped}")
                except Exception:
                    pass
    else:
        try:
            body_parts.append(str(msg.get_content()))
        except Exception:
            payload = msg.get_payload(decode=True)
            if payload:
                decoded, _ = _decode_text_bytes(payload)
                body_parts.append(decoded)

    header_block = "\n".join(f"{k.upper()}: {v}" for k, v in clean_headers.items())
    body_block = "\n\n".join(p.strip() for p in body_parts if p and p.strip())
    combined = f"=== EMAIL HEADERS ===\n{header_block}\n\n=== EMAIL BODY ===\n{body_block}"
    if attachments:
        combined += f"\n\n=== LISTED ATTACHMENTS (NOT EXECUTED) ===\n" + ", ".join(attachments)

    return combined[:MAX_EXTRACTED_TEXT_CHARS], {
        "headers": clean_headers,
        "listed_attachments": attachments,
    }


def _validate_audio_header(ext: str, data: bytes) -> bool:
    if len(data) < 12:
        return False
    if ext == ".wav":
        return data[:4] == b"RIFF" and data[8:12] == b"WAVE"
    if ext == ".flac":
        return data[:4] == b"fLaC"
    if ext == ".ogg":
        return data[:4] == b"OggS"
    if ext == ".mp3":
        return data[:3] == b"ID3" or (data[0] == 0xFF and (data[1] & 0xE0) == 0xE0)
    if ext == ".m4a":
        return b"ftyp" in data[:16]
    if ext == ".aac":
        return (data[0] == 0xFF and (data[1] & 0xF0) == 0xF0) or b"ftyp" in data[:16]
    return True


async def validate_and_process_uploads(
    files: List[UploadFile],
    investigation_id: str,
    settings: Settings,
) -> List[ProcessedEvidence]:
    """
    Validate all uploaded evidence files for type, count, and size, store safely on disk
    with UUID filenames, and extract text or prepare multimodal payloads.
    """
    if len(files) > settings.max_files_per_investigation:
        raise FileValidationError(
            f"Too many files uploaded ({len(files)}). Maximum allowed per investigation is "
            f"{settings.max_files_per_investigation}."
        )

    processed: List[ProcessedEvidence] = []
    total_bytes = 0

    inv_storage_dir = settings.storage_path / investigation_id
    inv_storage_dir.mkdir(parents=True, exist_ok=True)

    for upload in files:
        safe_orig_name = sanitize_filename(upload.filename)
        ext = Path(safe_orig_name).suffix.lower()

        if ext not in ALLOWED_EXTENSIONS:
            raise FileValidationError(
                f"Unsupported file type '{ext or 'unknown'}' for '{safe_orig_name}'. "
                f"Supported formats: PNG, JPG, JPEG, WEBP, PDF, TXT, EML, MP3, WAV, OGG, M4A, AAC, FLAC."
            )

        data = await upload.read()
        size = len(data)
        if size == 0:
            raise FileValidationError(f"Uploaded file '{safe_orig_name}' is empty (0 bytes).")

        if size > settings.max_file_size_bytes:
            raise FileValidationError(
                f"File '{safe_orig_name}' ({size / (1024 * 1024):.2f} MB) exceeds the "
                f"{settings.max_file_size_mb} MB per-file limit."
            )

        total_bytes += size
        if total_bytes > settings.max_total_upload_bytes:
            raise FileValidationError(
                f"Total upload size exceeds the {settings.max_total_upload_mb} MB per-investigation limit."
            )

        evidence_type = ALLOWED_EXTENSIONS[ext]
        canonical_mime = CANONICAL_MIME_BY_EXT[ext]
        sha256_hash = hashlib.sha256(data).hexdigest()

        # Store with non-executable random UUID filename
        stored_name = f"{uuid.uuid4().hex}{ext}"
        stored_path = inv_storage_dir / stored_name
        stored_path.write_bytes(data)

        extraction_status = "extracted"
        extracted_text: Optional[str] = None
        extraction_notes: Optional[str] = None
        extraction_meta: Dict[str, Any] = {}

        if evidence_type == "image":
            try:
                with Image.open(io.BytesIO(data)) as img:
                    img.verify()
                with Image.open(io.BytesIO(data)) as img2:
                    extraction_meta = {
                        "width": img2.width,
                        "height": img2.height,
                        "format": img2.format,
                    }
                extraction_status = "ready_for_multimodal"
                extraction_notes = "Valid image prepared for Gemini Vision inspection."
            except (UnidentifiedImageError, Exception):
                extraction_status = "failed"
                extraction_notes = (
                    "Image file appears corrupted or invalid and could not be decoded safely."
                )

        elif evidence_type == "pdf":
            try:
                extracted_text, extraction_meta = _extract_pdf_text(data)
                if not extracted_text.strip():
                    extraction_notes = (
                        "PDF opened successfully, but no selectable text was found (it may be scanned or image-only)."
                    )
                else:
                    extraction_notes = f"Extracted text from {extraction_meta.get('page_count', 1)} PDF page(s)."
            except Exception:
                extraction_status = "failed"
                extraction_notes = "PDF file appears corrupted, encrypted, or unreadable."

        elif evidence_type == "txt":
            try:
                extracted_text, encoding_used = _decode_text_bytes(data)
                extraction_meta = {"encoding": encoding_used, "char_count": len(extracted_text)}
                extraction_notes = "Plain text extracted safely."
            except Exception:
                extraction_status = "failed"
                extraction_notes = "Text file could not be decoded."

        elif evidence_type == "eml":
            try:
                extracted_text, extraction_meta = _extract_eml_content(data)
                if not extraction_meta.get("headers") and not extracted_text.strip():
                    extraction_status = "failed"
                    extraction_notes = "EML file contained no readable email headers or body."
                else:
                    extraction_notes = "Email headers and body parsed safely without executing attachments or links."
            except Exception:
                extraction_status = "failed"
                extraction_notes = "EML file appears malformed or unreadable."

        elif evidence_type == "audio":
            if _validate_audio_header(ext, data):
                extraction_status = "ready_for_multimodal"
                extraction_meta = {"size_bytes": size}
                extraction_notes = "Supported audio recording prepared for Gemini multimodal analysis."
            else:
                extraction_status = "failed"
                extraction_notes = "Audio file header does not match expected format or file is corrupted."

        processed.append(
            ProcessedEvidence(
                original_filename=safe_orig_name,
                stored_filename=stored_name,
                mime_type=canonical_mime,
                file_extension=ext,
                file_size_bytes=size,
                sha256_hash=sha256_hash,
                evidence_type=evidence_type,
                extraction_status=extraction_status,
                extracted_text=extracted_text,
                extraction_notes=extraction_notes,
                extraction_metadata=extraction_meta,
                raw_bytes=data,
            )
        )

    return processed

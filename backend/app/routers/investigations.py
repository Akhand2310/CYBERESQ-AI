import shutil
import uuid
from datetime import datetime, timezone
from typing import List, Optional, Set, Tuple

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile
from sqlalchemy import asc, case, desc, or_
from sqlalchemy.orm import Session, selectinload

from app.config import Settings, get_settings
from app.database import get_db
from app.models.investigation import (
    ActionRecommendation,
    ActivityLog,
    AIAnalysis,
    EvidenceItem,
    ExtractedIndicator,
    Investigation,
)
from app.schemas.investigation import (
    InvestigationDetailOut,
    InvestigationListResponse,
    InvestigationSummaryOut,
    InvestigationUpdateIn,
)
from app.services.file_processor import (
    FileValidationError,
    ProcessedEvidence,
    validate_and_process_uploads,
)
from app.services.gemini_service import GeminiExecutionResult, analyze_with_gemini
from app.services.indicator_extractor import extract_direct_indicators
from app.services.resources_service import VERIFIED_DATE, get_official_resources

router = APIRouter(prefix="/investigations", tags=["Investigations"])


def _generate_case_number(db: Session) -> str:
    year = datetime.now(timezone.utc).year
    count = db.query(Investigation).count() + 1
    while True:
        candidate = f"CYB-{year}-{count:04d}"
        exists = db.query(Investigation.id).filter(Investigation.case_number == candidate).first()
        if not exists:
            return candidate
        count += 1


def _to_summary(inv: Investigation) -> InvestigationSummaryOut:
    return InvestigationSummaryOut(
        id=inv.id,
        case_number=inv.case_number,
        title=inv.title,
        description=inv.description,
        incident_date=inv.incident_date,
        user_selected_category=inv.user_selected_category,
        preferred_language=inv.preferred_language,
        status=inv.status,
        ai_status=inv.ai_status,
        incident_classification=inv.incident_classification,
        risk_level=inv.risk_level,
        risk_score=inv.risk_score,
        confidence_level=inv.confidence_level,
        is_sample_data=inv.is_sample_data,
        is_shared=inv.is_shared,
        created_at=inv.created_at,
        updated_at=inv.updated_at,
        analyzed_at=inv.analyzed_at,
        evidence_count=len(inv.evidence_items),
        indicator_count=len(inv.indicators),
    )


def _to_detail(inv: Investigation) -> InvestigationDetailOut:
    return InvestigationDetailOut(
        **_to_summary(inv).model_dump(),
        share_token=inv.share_token,
        evidence_items=inv.evidence_items,
        indicators=inv.indicators,
        ai_analysis=inv.ai_analysis,
        actions=inv.actions,
    )


def _persist_analysis_and_recommendations(
    db: Session,
    inv: Investigation,
    gemini_result: GeminiExecutionResult,
    direct_indicator_keys: Set[Tuple[str, str]],
) -> None:
    """Persist AI analysis results, AI-extracted indicators, and recommended actions."""
    # Replace existing AI analysis & AI-inferred records if re-analyzing
    if inv.ai_analysis is not None:
        db.delete(inv.ai_analysis)
        db.flush()

    for old_ind in list(inv.indicators):
        if old_ind.source_origin == "ai_inferred":
            db.delete(old_ind)
    for old_act in list(inv.actions):
        db.delete(old_act)
    db.flush()

    out = gemini_result.output
    official_by_url = {res.url.rstrip("/"): res for res in get_official_resources()}

    if out is not None and gemini_result.status == "Completed":
        # Separate AI status from investigation workflow status (never overwrite user's Pending/Under Review/Resolved)
        inv.ai_status = "Completed"
        inv.incident_classification = out.incident_classification
        inv.risk_level = out.risk_level
        inv.risk_score = out.risk_score
        inv.confidence_level = out.confidence_level
        inv.analyzed_at = datetime.now(timezone.utc)

        ai_record = AIAnalysis(
            investigation_id=inv.id,
            model_name=gemini_result.model_name,
            status="Completed",
            error_message=gemini_result.error_message,
            analysis_language=out.analysis_language,
            investigation_summary=out.investigation_summary,
            incident_classification=out.incident_classification,
            risk_level=out.risk_level,
            risk_score=out.risk_score,
            confidence_level=out.confidence_level,
            risk_explanation=out.risk_explanation,
            suspicious_patterns=out.suspicious_patterns,
            evidence_supporting_findings=[item.model_dump() for item in out.evidence_supporting_findings],
            unverified_information=out.unverified_information,
            recommended_reporting_channels=[ch.model_dump() for ch in out.recommended_reporting_channels],
            limitations_and_uncertainty=out.limitations_and_uncertainty,
            raw_json_valid=gemini_result.raw_json_valid,
        )
        db.add(ai_record)

        # Add AI-extracted indicators without duplicating direct evidence extractions
        ai_ind_map = {
            "url": out.extracted_indicators.urls,
            "email": out.extracted_indicators.email_addresses,
            "phone": out.extracted_indicators.phone_numbers,
            "organisation": out.extracted_indicators.displayed_organisation_names,
            "keyword": out.extracted_indicators.suspicious_keywords,
        }
        seen_ai: Set[Tuple[str, str]] = set(direct_indicator_keys)
        for ind_type, values in ai_ind_map.items():
            for raw_val in values:
                val = str(raw_val).strip()[:480]
                if not val:
                    continue
                norm_key = (ind_type, val.lower() if ind_type in ("email", "keyword") else val)
                if norm_key in seen_ai:
                    continue
                seen_ai.add(norm_key)
                db.add(
                    ExtractedIndicator(
                        investigation_id=inv.id,
                        indicator_type=ind_type,
                        value=val,
                        source_origin="ai_inferred",
                        verification_status="unverified",
                        context_note="Observed by Gemini AI model in submitted evidence.",
                    )
                )

        # Persist Immediate & Follow-Up actions with explicit AI-Generated Recommendation provenance
        for item in out.immediate_safety_recommendations:
            db.add(
                ActionRecommendation(
                    investigation_id=inv.id,
                    tier="immediate",
                    title=item.title[:240],
                    description=item.description,
                    status="pending",
                    source_origin="ai_generated_recommendation",
                )
            )
        for item in out.follow_up_recommendations:
            db.add(
                ActionRecommendation(
                    investigation_id=inv.id,
                    tier="follow_up",
                    title=item.title[:240],
                    description=item.description,
                    status="pending",
                    source_origin="ai_generated_recommendation",
                )
            )

        # Persist Reporting channels: Verified Official Source ONLY when matched in verified OFFICIAL_RESOURCES
        for ch in out.recommended_reporting_channels:
            clean_url = ch.official_url.rstrip("/") if ch.official_url else None
            matched_res = official_by_url.get(clean_url) if clean_url else None
            if matched_res:
                origin = "verified_official_source"
            elif clean_url:
                origin = "unverified_source"
            else:
                origin = "ai_generated_recommendation"
            db.add(
                ActionRecommendation(
                    investigation_id=inv.id,
                    tier="reporting",
                    title=ch.channel_name[:240],
                    description=(
                        f"{ch.when_to_use}"
                        + (f" Helpline: {ch.helpline}." if ch.helpline else "")
                    ),
                    status="pending",
                    source_origin=origin,
                    official_url=matched_res.url if matched_res else ch.official_url,
                    verified_source_name=matched_res.verified_source if matched_res else None,
                    verified_date=VERIFIED_DATE if matched_res else None,
                )
            )
    else:
        # AI unavailable or failed: update ONLY ai_status, keep investigation status intact (e.g. Pending)
        inv.ai_status = "Unavailable" if gemini_result.status == "Unavailable" else "Failed"
        db.add(
            AIAnalysis(
                investigation_id=inv.id,
                model_name=gemini_result.model_name,
                status=inv.ai_status,
                error_message=gemini_result.error_message,
                analysis_language=inv.preferred_language,
                raw_json_valid=False,
            )
        )
        # Provide baseline CYBERESQ-AI Platform Guidance + Verified Official Source reporting link
        baseline_actions = [
            (
                "immediate",
                "Do not click links, reply, or share OTPs/passwords",
                "Avoid interacting with the suspicious message, link, or caller until verified through an official website or app.",
                "platform_guidance",
                None,
                "CYBERESQ-AI Platform Guidance",
                None,
            ),
            (
                "follow_up",
                "Preserve original messages, screenshots, and transaction records",
                "Keep unmodified copies of screenshots, email headers, and payment references in case formal reporting is needed.",
                "platform_guidance",
                None,
                "CYBERESQ-AI Platform Guidance",
                None,
            ),
            (
                "reporting",
                "National Cyber Crime Reporting Portal (India) — Helpline 1930",
                "If financial fraud or cybercrime occurred in India, report immediately on the official portal or call 1930.",
                "verified_official_source",
                "https://cybercrime.gov.in",
                "Ministry of Home Affairs, Government of India",
                VERIFIED_DATE,
            ),
        ]
        for tier, title_txt, desc_txt, origin, url_txt, src_name, v_date in baseline_actions:
            db.add(
                ActionRecommendation(
                    investigation_id=inv.id,
                    tier=tier,
                    title=title_txt,
                    description=desc_txt,
                    status="pending",
                    source_origin=origin,
                    official_url=url_txt,
                    verified_source_name=src_name,
                    verified_date=v_date,
                )
            )


@router.post("", response_model=InvestigationDetailOut, status_code=201)
async def create_investigation(
    title: str = Form(..., min_length=3, max_length=200),
    description: str = Form(..., min_length=10, max_length=20000),
    incident_date: Optional[str] = Form(default=None),
    user_selected_category: Optional[str] = Form(default=None),
    preferred_language: str = Form(default="English"),
    files: Optional[List[UploadFile]] = File(default=None),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
):
    clean_lang = "Hindi" if preferred_language.strip().lower() == "hindi" else "English"
    clean_title = title.strip()
    clean_desc = description.strip()
    if len(clean_title) < 3 or len(clean_desc) < 10:
        raise HTTPException(
            status_code=422,
            detail="Investigation title (min 3 chars) and incident description (min 10 chars) are required.",
        )

    inv_id = str(uuid.uuid4())
    case_number = _generate_case_number(db)

    upload_list = [f for f in (files or []) if f.filename]
    processed_files: List[ProcessedEvidence] = []
    if upload_list:
        try:
            processed_files = await validate_and_process_uploads(upload_list, inv_id, settings)
        except FileValidationError as exc:
            # Clean any partial files written for this failed request
            shutil.rmtree(settings.storage_path / inv_id, ignore_errors=True)
            raise HTTPException(status_code=400, detail=str(exc))

    inv = Investigation(
        id=inv_id,
        case_number=case_number,
        title=clean_title,
        description=clean_desc,
        incident_date=incident_date.strip() if incident_date and incident_date.strip() else None,
        user_selected_category=(
            user_selected_category.strip()
            if user_selected_category and user_selected_category.strip()
            else None
        ),
        preferred_language=clean_lang,
        status="Pending",
        ai_status="Processing",
        is_sample_data=False,
    )
    db.add(inv)
    db.flush()

    # Save EvidenceItem rows and gather text for deterministic extraction
    combined_text_parts = [clean_desc]
    for pf in processed_files:
        db.add(
            EvidenceItem(
                investigation_id=inv.id,
                original_filename=pf.original_filename,
                stored_filename=pf.stored_filename,
                mime_type=pf.mime_type,
                file_extension=pf.file_extension,
                file_size_bytes=pf.file_size_bytes,
                sha256_hash=pf.sha256_hash,
                evidence_type=pf.evidence_type,
                extraction_status=pf.extraction_status,
                extracted_text=pf.extracted_text,
                extraction_notes=pf.extraction_notes,
                extraction_metadata=pf.extraction_metadata,
            )
        )
        if pf.extracted_text:
            combined_text_parts.append(pf.extracted_text)

    # Context-aware deterministic indicator extraction directly from text/documents
    extraction_result = extract_direct_indicators("\n\n".join(combined_text_parts))
    direct_keys: Set[Tuple[str, str]] = set()
    for obs in extraction_result.observables:
        norm_key = (obs.indicator_type, obs.value.lower() if obs.indicator_type in ("email", "keyword") else obs.value)
        if norm_key in direct_keys:
            continue
        direct_keys.add(norm_key)
        db.add(
            ExtractedIndicator(
                investigation_id=inv.id,
                indicator_type=obs.indicator_type,
                value=obs.value,
                source_origin="evidence_direct",
                verification_status="unverified",
                context_note=obs.context_note,
            )
        )

    # Execute Gemini Investigation Engine
    gemini_result = analyze_with_gemini(
        title=clean_title,
        description=clean_desc,
        incident_date=inv.incident_date,
        user_category=inv.user_selected_category,
        preferred_language=clean_lang,
        evidence_items=processed_files,
        settings=settings,
    )

    _persist_analysis_and_recommendations(db, inv, gemini_result, direct_keys)

    db.add(
        ActivityLog(
            investigation_id=inv.id,
            event_type="investigation_created",
            message=(
                f"Created {inv.case_number} ('{inv.title[:60]}') with {len(processed_files)} file(s); "
                f"status={inv.status}, ai_status={inv.ai_status}."
            ),
        )
    )
    db.commit()

    created = (
        db.query(Investigation)
        .options(
            selectinload(Investigation.evidence_items),
            selectinload(Investigation.indicators),
            selectinload(Investigation.ai_analysis),
            selectinload(Investigation.actions),
        )
        .filter(Investigation.id == inv.id)
        .first()
    )
    return _to_detail(created)


@router.post("/{investigation_id}/analyze", response_model=InvestigationDetailOut)
def reanalyze_investigation(
    investigation_id: str,
    preferred_language: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
):
    """Re-run Gemini analysis on an existing investigation using persisted evidence files."""
    inv = (
        db.query(Investigation)
        .options(
            selectinload(Investigation.evidence_items),
            selectinload(Investigation.indicators),
            selectinload(Investigation.ai_analysis),
            selectinload(Investigation.actions),
        )
        .filter(Investigation.id == investigation_id)
        .first()
    )
    if not inv:
        raise HTTPException(status_code=404, detail="Investigation not found.")

    if preferred_language:
        inv.preferred_language = "Hindi" if preferred_language.strip().lower() == "hindi" else "English"

    reconstructed: List[ProcessedEvidence] = []
    inv_dir = settings.storage_path / inv.id
    for ev in inv.evidence_items:
        raw_bytes = b""
        if ev.stored_filename:
            file_path = inv_dir / ev.stored_filename
            if file_path.exists():
                raw_bytes = file_path.read_bytes()
        reconstructed.append(
            ProcessedEvidence(
                original_filename=ev.original_filename,
                stored_filename=ev.stored_filename or "",
                mime_type=ev.mime_type,
                file_extension=ev.file_extension,
                file_size_bytes=ev.file_size_bytes,
                sha256_hash=ev.sha256_hash or "",
                evidence_type=ev.evidence_type,
                extraction_status=ev.extraction_status,
                extracted_text=ev.extracted_text,
                extraction_notes=ev.extraction_notes,
                extraction_metadata=ev.extraction_metadata or {},
                raw_bytes=raw_bytes,
            )
        )

    direct_keys = {
        (ind.indicator_type, ind.value.lower() if ind.indicator_type in ("email", "keyword") else ind.value)
        for ind in inv.indicators
        if ind.source_origin == "evidence_direct"
    }

    inv.ai_status = "Processing"
    gemini_result = analyze_with_gemini(
        title=inv.title,
        description=inv.description,
        incident_date=inv.incident_date,
        user_category=inv.user_selected_category,
        preferred_language=inv.preferred_language,
        evidence_items=reconstructed,
        settings=settings,
    )
    _persist_analysis_and_recommendations(db, inv, gemini_result, direct_keys)

    db.add(
        ActivityLog(
            investigation_id=inv.id,
            event_type="investigation_reanalyzed",
            message=f"Re-ran AI analysis on {inv.case_number}; status={inv.status}, ai_status={inv.ai_status}.",
        )
    )
    db.commit()

    refreshed = (
        db.query(Investigation)
        .options(
            selectinload(Investigation.evidence_items),
            selectinload(Investigation.indicators),
            selectinload(Investigation.ai_analysis),
            selectinload(Investigation.actions),
        )
        .filter(Investigation.id == inv.id)
        .first()
    )
    return _to_detail(refreshed)


@router.get("", response_model=InvestigationListResponse)
def list_investigations(
    q: Optional[str] = Query(default=None),
    risk_level: Optional[str] = Query(default=None),
    category: Optional[str] = Query(default=None),
    status: Optional[str] = Query(default=None),
    ai_status: Optional[str] = Query(default=None),
    sort: str = Query(default="newest"),
    db: Session = Depends(get_db),
):
    query = db.query(Investigation).options(
        selectinload(Investigation.evidence_items),
        selectinload(Investigation.indicators),
    )

    if q and q.strip():
        term = f"%{q.strip()}%"
        query = query.filter(
            or_(
                Investigation.title.ilike(term),
                Investigation.description.ilike(term),
                Investigation.case_number.ilike(term),
                Investigation.incident_classification.ilike(term),
            )
        )

    if risk_level and risk_level != "all":
        query = query.filter(Investigation.risk_level == risk_level)

    if category and category != "all":
        query = query.filter(
            or_(
                Investigation.incident_classification == category,
                Investigation.user_selected_category == category,
            )
        )

    if status and status != "all":
        query = query.filter(Investigation.status == status)

    if ai_status and ai_status != "all":
        query = query.filter(Investigation.ai_status == ai_status)

    if sort == "oldest":
        query = query.order_by(asc(Investigation.created_at))
    elif sort == "risk_desc":
        risk_rank = case(
            (Investigation.risk_level == "Critical", 4),
            (Investigation.risk_level == "High", 3),
            (Investigation.risk_level == "Medium", 2),
            (Investigation.risk_level == "Low", 1),
            else_=0,
        )
        query = query.order_by(desc(risk_rank), desc(Investigation.created_at))
    else:
        query = query.order_by(desc(Investigation.created_at))

    rows = query.all()
    return InvestigationListResponse(
        items=[_to_summary(inv) for inv in rows],
        total=len(rows),
    )


@router.get("/{investigation_id}", response_model=InvestigationDetailOut)
def get_investigation_detail(investigation_id: str, db: Session = Depends(get_db)):
    inv = (
        db.query(Investigation)
        .options(
            selectinload(Investigation.evidence_items),
            selectinload(Investigation.indicators),
            selectinload(Investigation.ai_analysis),
            selectinload(Investigation.actions),
        )
        .filter(Investigation.id == investigation_id)
        .first()
    )
    if not inv:
        raise HTTPException(status_code=404, detail="Investigation not found.")
    return _to_detail(inv)


@router.patch("/{investigation_id}", response_model=InvestigationDetailOut)
def update_investigation(
    investigation_id: str,
    payload: InvestigationUpdateIn,
    db: Session = Depends(get_db),
):
    inv = (
        db.query(Investigation)
        .options(
            selectinload(Investigation.evidence_items),
            selectinload(Investigation.indicators),
            selectinload(Investigation.ai_analysis),
            selectinload(Investigation.actions),
        )
        .filter(Investigation.id == investigation_id)
        .first()
    )
    if not inv:
        raise HTTPException(status_code=404, detail="Investigation not found.")

    changes: List[str] = []
    if payload.status is not None and payload.status != inv.status:
        inv.status = payload.status
        changes.append(f"status->{payload.status}")
    if payload.title is not None and payload.title.strip() != inv.title:
        inv.title = payload.title.strip()
        changes.append("title updated")

    if changes:
        db.add(
            ActivityLog(
                investigation_id=inv.id,
                event_type="investigation_updated",
                message=f"Updated {inv.case_number}: {', '.join(changes)}.",
            )
        )
        db.commit()
        db.refresh(inv)

    return _to_detail(inv)


@router.delete("/{investigation_id}")
def delete_investigation(
    investigation_id: str,
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
):
    inv = db.query(Investigation).filter(Investigation.id == investigation_id).first()
    if not inv:
        raise HTTPException(status_code=404, detail="Investigation not found.")

    case_num = inv.case_number
    db.delete(inv)
    db.add(
        ActivityLog(
            investigation_id=None,
            event_type="investigation_deleted",
            message=f"Deleted investigation {case_num} and purged stored evidence files.",
        )
    )
    db.commit()

    # Remove stored evidence files safely from disk
    inv_dir = settings.storage_path / investigation_id
    if inv_dir.exists() and inv_dir.is_dir():
        shutil.rmtree(inv_dir, ignore_errors=True)

    return {"deleted": True, "id": investigation_id, "case_number": case_num}

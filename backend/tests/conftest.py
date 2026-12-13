import io
from pathlib import Path
import pytest
from fastapi.testclient import TestClient
from PIL import Image
from reportlab.pdfgen import canvas
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.config import Settings, get_settings
from app.database import Base, get_db
from app.main import app


@pytest.fixture()
def test_env(tmp_path: Path):
    db_path = tmp_path / "test_cyberesq.db"
    storage_path = tmp_path / "storage"
    storage_path.mkdir(parents=True, exist_ok=True)

    engine = create_engine(
        f"sqlite:///{db_path}",
        connect_args={"check_same_thread": False},
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    test_settings = Settings(
        database_url=f"sqlite:///{db_path}",
        gemini_api_key="",
        gemini_model="gemini-2.5-flash",
        storage_dir=str(storage_path),
        max_file_size_mb=1,
        max_total_upload_mb=2,
        max_files_per_investigation=5,
    )

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    def override_get_settings():
        return test_settings

    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_settings] = override_get_settings

    with TestClient(app) as client:
        yield client, test_settings, TestingSessionLocal

    app.dependency_overrides.clear()
    engine.dispose()


def make_png_bytes() -> bytes:
    buf = io.BytesIO()
    img = Image.new("RGB", (64, 64), color=(180, 30, 30))
    img.save(buf, format="PNG")
    return buf.getvalue()


def make_pdf_bytes(text: str = "Urgent KYC update required at http://fake-bank-kyc.example.in") -> bytes:
    buf = io.BytesIO()
    c = canvas.Canvas(buf)
    c.drawString(72, 720, text)
    c.save()
    return buf.getvalue()


def make_eml_bytes() -> bytes:
    raw = (
        "From: Security Desk <alerts@fake-support.example.com>\r\n"
        "To: user@example.org\r\n"
        "Subject: Urgent Account Verification Required\r\n"
        "Reply-To: collector@malicious.example.net\r\n"
        "\r\n"
        "Dear customer, your account will be blocked. Visit https://verify-login.example.com/kyc "
        "or call +91-9876543210 immediately.\r\n"
    )
    return raw.encode("utf-8")


def make_wav_bytes() -> bytes:
    # Minimal valid RIFF/WAVE header + silence
    data_size = 1600
    riff_size = 36 + data_size
    header = (
        b"RIFF"
        + riff_size.to_bytes(4, "little")
        + b"WAVEfmt "
        + (16).to_bytes(4, "little")
        + (1).to_bytes(2, "little")
        + (1).to_bytes(2, "little")
        + (8000).to_bytes(4, "little")
        + (8000).to_bytes(4, "little")
        + (1).to_bytes(2, "little")
        + (8).to_bytes(2, "little")
        + b"data"
        + data_size.to_bytes(4, "little")
    )
    return header + (b"\x80" * data_size)

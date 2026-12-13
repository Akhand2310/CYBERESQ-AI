import shutil
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.config import Settings, get_settings
from app.database import get_db
from app.models.investigation import ActivityLog, Investigation, UserPreference
from app.schemas.dashboard import SettingsResponse, SettingsUpdate

router = APIRouter(prefix="/settings", tags=["Settings"])


def _get_or_create_prefs(db: Session) -> UserPreference:
    prefs = db.query(UserPreference).filter(UserPreference.id == 1).first()
    if not prefs:
        prefs = UserPreference(id=1, preferred_language="English", region="India")
        db.add(prefs)
        db.commit()
        db.refresh(prefs)
    return prefs


@router.get("", response_model=SettingsResponse)
def get_app_settings(
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
):
    prefs = _get_or_create_prefs(db)
    total_inv = db.query(Investigation).count()
    db_backend = "SQLite" if settings.database_url.startswith("sqlite") else "PostgreSQL / SQL"

    return SettingsResponse(
        preferred_language="Hindi" if prefs.preferred_language == "Hindi" else "English",
        region=prefs.region,
        app_name=settings.app_name,
        app_version=settings.app_version,
        ai_configured=settings.is_gemini_configured,
        ai_model=settings.gemini_model,
        database_backend=db_backend,
        max_file_size_mb=settings.max_file_size_mb,
        max_total_upload_mb=settings.max_total_upload_mb,
        max_files_per_investigation=settings.max_files_per_investigation,
        total_investigations_stored=total_inv,
    )


@router.patch("", response_model=SettingsResponse)
def update_app_settings(
    payload: SettingsUpdate,
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
):
    prefs = _get_or_create_prefs(db)
    if payload.preferred_language is not None:
        prefs.preferred_language = payload.preferred_language
    if payload.region is not None:
        prefs.region = payload.region.strip()
    db.commit()
    db.refresh(prefs)
    return get_app_settings(db=db, settings=settings)


@router.delete("/data")
def purge_all_local_data(
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
):
    """Delete all investigations, evidence metadata, indicators, and stored files."""
    count = db.query(Investigation).count()
    for inv in db.query(Investigation).all():
        db.delete(inv)
    db.query(ActivityLog).delete()
    db.commit()

    storage_root = settings.storage_path
    if storage_root.exists():
        for child in storage_root.iterdir():
            if child.is_dir():
                shutil.rmtree(child, ignore_errors=True)
            else:
                child.unlink(missing_ok=True)

    return {"deleted_investigations": count, "status": "purged"}

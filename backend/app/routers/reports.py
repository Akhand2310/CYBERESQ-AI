import secrets
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response
from sqlalchemy.orm import Session, selectinload

from app.database import get_db
from app.models.investigation import ActivityLog, Investigation
from app.schemas.investigation import ShareToggleResponse
from app.services.report_service import generate_investigation_pdf

router = APIRouter(prefix="/reports", tags=["Reports"])


@router.get("/{investigation_id}/pdf")
def download_investigation_pdf(investigation_id: str, db: Session = Depends(get_db)):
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

    pdf_bytes = generate_investigation_pdf(inv)
    filename = f"CYBERESQ-Report-{inv.case_number}.pdf"

    db.add(
        ActivityLog(
            investigation_id=inv.id,
            event_type="report_generated",
            message=f"Generated downloadable PDF report for {inv.case_number}.",
        )
    )
    db.commit()

    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "X-Content-Type-Options": "nosniff",
        },
    )


@router.post("/{investigation_id}/share", response_model=ShareToggleResponse)
def toggle_report_share(
    investigation_id: str,
    enable: bool = True,
    db: Session = Depends(get_db),
):
    inv = db.query(Investigation).filter(Investigation.id == investigation_id).first()
    if not inv:
        raise HTTPException(status_code=404, detail="Investigation not found.")

    if enable:
        if not inv.share_token:
            inv.share_token = secrets.token_urlsafe(24)
        inv.is_shared = True
        msg = f"Enabled read-only report sharing for {inv.case_number} (raw evidence files remain private)."
    else:
        inv.is_shared = False
        inv.share_token = None
        msg = f"Disabled report sharing and revoked share token for {inv.case_number}."

    db.add(ActivityLog(investigation_id=inv.id, event_type="share_updated", message=msg))
    db.commit()
    db.refresh(inv)

    return ShareToggleResponse(
        id=inv.id,
        is_shared=inv.is_shared,
        share_token=inv.share_token,
        privacy_note=(
            "Shared reports expose only the structured summary, risk assessment, and action plan. "
            "Private uploaded evidence files and raw extracted document contents are never exposed."
        ),
    )


@router.get("/shared/{share_token}")
def get_shared_report(share_token: str, db: Session = Depends(get_db)):
    inv = (
        db.query(Investigation)
        .options(
            selectinload(Investigation.ai_analysis),
            selectinload(Investigation.actions),
            selectinload(Investigation.indicators),
        )
        .filter(Investigation.share_token == share_token, Investigation.is_shared.is_(True))
        .first()
    )
    if not inv:
        raise HTTPException(status_code=404, detail="Shared report not found or sharing has been revoked.")

    ai = inv.ai_analysis
    return {
        "case_number": inv.case_number,
        "title": inv.title,
        "status": inv.status,
        "ai_status": inv.ai_status,
        "preferred_language": inv.preferred_language,
        "incident_classification": inv.incident_classification,
        "risk_level": inv.risk_level,
        "risk_score": inv.risk_score,
        "confidence_level": inv.confidence_level,
        "analyzed_at": inv.analyzed_at,
        "is_sample_data": inv.is_sample_data,
        "privacy_notice": "Raw uploaded files and private evidence text are excluded from shared views.",
        "ai_analysis": {
            "model_name": ai.model_name if ai else None,
            "investigation_summary": ai.investigation_summary if ai else None,
            "risk_explanation": ai.risk_explanation if ai else None,
            "suspicious_patterns": ai.suspicious_patterns if ai else [],
            "unverified_information": ai.unverified_information if ai else [],
            "limitations_and_uncertainty": ai.limitations_and_uncertainty if ai else None,
        },
        "indicators": [
            {
                "indicator_type": ind.indicator_type,
                "value": ind.value,
                "source_origin": ind.source_origin,
                "verification_status": ind.verification_status,
            }
            for ind in inv.indicators
        ],
        "actions": [
            {
                "tier": act.tier,
                "title": act.title,
                "description": act.description,
                "official_url": act.official_url,
            }
            for act in inv.actions
        ],
    }

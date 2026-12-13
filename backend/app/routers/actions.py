from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import desc
from sqlalchemy.orm import Session, selectinload

from app.database import get_db
from app.models.investigation import ActionRecommendation, ActivityLog
from app.schemas.dashboard import ActionCenterResponse, ActionItemWithCase
from app.schemas.investigation import ActionRecommendationOut, ActionUpdateIn
from app.services.resources_service import get_official_resources

router = APIRouter(prefix="/actions", tags=["Action Center"])


@router.get("", response_model=ActionCenterResponse)
def get_action_center(db: Session = Depends(get_db)):
    rows = (
        db.query(ActionRecommendation)
        .options(selectinload(ActionRecommendation.investigation))
        .order_by(desc(ActionRecommendation.created_at))
        .all()
    )

    items = [
        ActionItemWithCase(
            id=act.id,
            investigation_id=act.investigation_id,
            tier=act.tier,
            title=act.title,
            description=act.description,
            status=act.status,
            source_origin=act.source_origin,
            official_url=act.official_url,
            verified_source_name=act.verified_source_name,
            verified_date=act.verified_date,
            created_at=act.created_at,
            updated_at=act.updated_at,
            case_number=act.investigation.case_number if act.investigation else "N/A",
            investigation_title=act.investigation.title if act.investigation else "Unknown Investigation",
            risk_level=act.investigation.risk_level if act.investigation else None,
        )
        for act in rows
    ]

    return ActionCenterResponse(
        actions=items,
        official_resources=get_official_resources(),
    )


@router.patch("/{action_id}", response_model=ActionRecommendationOut)
def update_action_status(
    action_id: str,
    payload: ActionUpdateIn,
    db: Session = Depends(get_db),
):
    act = db.query(ActionRecommendation).filter(ActionRecommendation.id == action_id).first()
    if not act:
        raise HTTPException(status_code=404, detail="Action recommendation not found.")

    act.status = payload.status
    db.add(
        ActivityLog(
            investigation_id=act.investigation_id,
            event_type="action_updated",
            message=f"Action '{act.title[:80]}' marked as {payload.status}.",
        )
    )
    db.commit()
    db.refresh(act)
    return act

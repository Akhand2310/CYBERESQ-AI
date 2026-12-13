from collections import Counter
from fastapi import APIRouter, Depends
from sqlalchemy import desc
from sqlalchemy.orm import Session, selectinload

from app.config import Settings, get_settings
from app.database import get_db
from app.models.investigation import ActivityLog, Investigation
from app.schemas.dashboard import ActivityItem, DashboardStatsResponse
from app.schemas.investigation import InvestigationSummaryOut

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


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


@router.get("", response_model=DashboardStatsResponse)
def get_dashboard_stats(
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
):
    investigations = (
        db.query(Investigation)
        .options(selectinload(Investigation.evidence_items), selectinload(Investigation.indicators))
        .order_by(desc(Investigation.created_at))
        .all()
    )

    total = len(investigations)
    high_risk = sum(1 for inv in investigations if inv.risk_level in ("Critical", "High"))
    resolved = sum(1 for inv in investigations if inv.status == "Resolved")
    under_review = sum(1 for inv in investigations if inv.status == "Under Review")
    pending = sum(1 for inv in investigations if inv.status == "Pending")
    sample_count = sum(1 for inv in investigations if inv.is_sample_data)
    real_count = total - sample_count

    category_counter: Counter = Counter()
    risk_counter: Counter = Counter({"Critical": 0, "High": 0, "Medium": 0, "Low": 0, "Unassessed": 0})
    ai_status_counter: Counter = Counter(
        {"Not Started": 0, "Processing": 0, "Completed": 0, "Unavailable": 0, "Failed": 0}
    )

    for inv in investigations:
        cat = inv.incident_classification or inv.user_selected_category or "Unclassified"
        category_counter[cat] += 1
        if inv.risk_level in ("Critical", "High", "Medium", "Low"):
            risk_counter[inv.risk_level] += 1
        else:
            risk_counter["Unassessed"] += 1
        ai_stat = inv.ai_status if inv.ai_status in ai_status_counter else "Not Started"
        ai_status_counter[ai_stat] += 1

    recent_logs = db.query(ActivityLog).order_by(desc(ActivityLog.created_at)).limit(12).all()

    return DashboardStatsResponse(
        total_investigations=total,
        high_risk_investigations=high_risk,
        resolved_investigations=resolved,
        under_review_investigations=under_review,
        pending_investigations=pending,
        sample_count=sample_count,
        real_count=real_count,
        category_distribution=dict(category_counter),
        risk_distribution=dict(risk_counter),
        ai_status_distribution=dict(ai_status_counter),
        recent_investigations=[_to_summary(inv) for inv in investigations[:6]],
        recent_activity=[
            ActivityItem(
                id=log.id,
                investigation_id=log.investigation_id,
                event_type=log.event_type,
                message=log.message,
                created_at=log.created_at,
            )
            for log in recent_logs
        ],
        ai_configured=settings.is_gemini_configured,
        ai_model=settings.gemini_model,
    )

from collections import defaultdict
from typing import Dict, List, Optional, Tuple
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session, selectinload

from app.database import get_db
from app.models.investigation import AIAnalysis, ExtractedIndicator, Investigation
from app.schemas.dashboard import (
    RepeatedPatternItem,
    ThreatIntelItem,
    ThreatIntelRelatedCase,
    ThreatIntelResponse,
)

router = APIRouter(prefix="/threat-intel", tags=["Threat Intelligence"])


@router.get("", response_model=ThreatIntelResponse)
def get_threat_intelligence(
    indicator_type: Optional[str] = Query(default=None),
    q: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
):
    query = db.query(ExtractedIndicator).options(selectinload(ExtractedIndicator.investigation))
    if indicator_type and indicator_type != "all":
        query = query.filter(ExtractedIndicator.indicator_type == indicator_type)

    rows = query.all()

    grouped: Dict[Tuple[str, str], dict] = {}
    for row in rows:
        if q and q.strip().lower() not in row.value.lower():
            continue
        key = (row.indicator_type, row.value)
        if key not in grouped:
            grouped[key] = {
                "indicator_type": row.indicator_type,
                "value": row.value,
                "origins": set(),
                "verification_status": row.verification_status,
                "cases": {},
            }
        grouped[key]["origins"].add(row.source_origin)
        if row.investigation:
            grouped[key]["cases"][row.investigation.id] = ThreatIntelRelatedCase(
                investigation_id=row.investigation.id,
                case_number=row.investigation.case_number,
                title=row.investigation.title,
                risk_level=row.investigation.risk_level,
            )

    items: List[ThreatIntelItem] = []
    for entry in grouped.values():
        cases_list = list(entry["cases"].values())
        items.append(
            ThreatIntelItem(
                indicator_type=entry["indicator_type"],
                value=entry["value"],
                occurrence_count=len(cases_list) or 1,
                source_origins=sorted(entry["origins"]),
                verification_status=entry["verification_status"],
                verification_note=(
                    "Extracted from submitted evidence or AI analysis; not verified against external "
                    "threat-intelligence feeds."
                ),
                related_investigations=cases_list,
            )
        )

    items.sort(key=lambda x: (-x.occurrence_count, x.indicator_type, x.value))

    # Aggregate repeated suspicious patterns across AI analyses
    analyses = db.query(AIAnalysis).options(selectinload(AIAnalysis.investigation)).all()
    pattern_map: Dict[str, List[str]] = defaultdict(list)
    for analysis in analyses:
        case_ref = analysis.investigation.case_number if analysis.investigation else analysis.investigation_id
        for pattern in analysis.suspicious_patterns or []:
            norm = str(pattern).strip()
            if norm and case_ref not in pattern_map[norm]:
                pattern_map[norm].append(case_ref)

    repeated_patterns = [
        RepeatedPatternItem(
            pattern=pat,
            occurrence_count=len(cases),
            related_cases=cases,
        )
        for pat, cases in pattern_map.items()
    ]
    repeated_patterns.sort(key=lambda x: (-x.occurrence_count, x.pattern))

    return ThreatIntelResponse(
        indicators=items,
        repeated_patterns=repeated_patterns[:30],
        total_unique_indicators=len(items),
        external_feed_status=(
            "No external live threat-feed APIs are connected. All observables shown are extracted "
            "locally from user-submitted investigations and are unverified externally."
        ),
    )

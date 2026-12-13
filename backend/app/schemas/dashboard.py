from datetime import datetime
from typing import Dict, List, Literal, Optional
from pydantic import BaseModel, Field

from app.schemas.investigation import ActionRecommendationOut, InvestigationSummaryOut


class ActivityItem(BaseModel):
    id: str
    investigation_id: Optional[str] = None
    event_type: str
    message: str
    created_at: datetime


class DashboardStatsResponse(BaseModel):
    total_investigations: int
    high_risk_investigations: int
    resolved_investigations: int
    under_review_investigations: int
    pending_investigations: int
    sample_count: int
    real_count: int
    category_distribution: Dict[str, int]
    risk_distribution: Dict[str, int]
    ai_status_distribution: Dict[str, int]
    recent_investigations: List[InvestigationSummaryOut]
    recent_activity: List[ActivityItem]
    ai_configured: bool
    ai_model: str


class ThreatIntelRelatedCase(BaseModel):
    investigation_id: str
    case_number: str
    title: str
    risk_level: Optional[str] = None


class ThreatIntelItem(BaseModel):
    indicator_type: str
    value: str
    occurrence_count: int
    source_origins: List[str]
    verification_status: str
    verification_note: str
    related_investigations: List[ThreatIntelRelatedCase]


class RepeatedPatternItem(BaseModel):
    pattern: str
    occurrence_count: int
    related_cases: List[str]


class ThreatIntelResponse(BaseModel):
    indicators: List[ThreatIntelItem]
    repeated_patterns: List[RepeatedPatternItem]
    total_unique_indicators: int
    external_feed_status: str


class OfficialResource(BaseModel):
    id: str
    name: str
    region: str
    category: str
    url: str
    helpline: Optional[str] = None
    description: str
    when_to_use: str
    verified_source: str
    verified_date: str


class ActionItemWithCase(ActionRecommendationOut):
    case_number: str
    investigation_title: str
    risk_level: Optional[str] = None


class ActionCenterResponse(BaseModel):
    actions: List[ActionItemWithCase]
    official_resources: List[OfficialResource]


class SettingsResponse(BaseModel):
    preferred_language: Literal["English", "Hindi"]
    region: str
    app_name: str
    app_version: str
    ai_configured: bool
    ai_model: str
    database_backend: str
    max_file_size_mb: int
    max_total_upload_mb: int
    max_files_per_investigation: int
    total_investigations_stored: int


class SettingsUpdate(BaseModel):
    preferred_language: Optional[Literal["English", "Hindi"]] = None
    region: Optional[str] = Field(default=None, min_length=2, max_length=40)


class HealthResponse(BaseModel):
    status: Literal["ok", "degraded"]
    database_connected: bool
    ai_configured: bool
    ai_model: str
    app_version: str
    timestamp: datetime

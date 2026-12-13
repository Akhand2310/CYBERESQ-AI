from datetime import datetime
from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, ConfigDict, Field


class EvidenceItemOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    original_filename: str
    mime_type: str
    file_extension: str
    file_size_bytes: int
    sha256_hash: Optional[str] = None
    evidence_type: str
    extraction_status: str
    extracted_text: Optional[str] = None
    extraction_notes: Optional[str] = None
    extraction_metadata: Optional[Dict[str, Any]] = None
    created_at: datetime


class ExtractedIndicatorOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    indicator_type: str
    value: str
    source_origin: str
    verification_status: str
    context_note: Optional[str] = None
    created_at: datetime


class AIAnalysisOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    model_name: str
    status: str
    error_message: Optional[str] = None
    analysis_language: str
    investigation_summary: Optional[str] = None
    incident_classification: Optional[str] = None
    risk_level: Optional[str] = None
    risk_score: Optional[int] = None
    confidence_level: Optional[str] = None
    risk_explanation: Optional[str] = None
    suspicious_patterns: List[str] = Field(default_factory=list)
    evidence_supporting_findings: List[Dict[str, Any]] = Field(default_factory=list)
    unverified_information: List[str] = Field(default_factory=list)
    recommended_reporting_channels: List[Dict[str, Any]] = Field(default_factory=list)
    limitations_and_uncertainty: Optional[str] = None
    raw_json_valid: bool = True
    created_at: datetime


class ActionRecommendationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    investigation_id: str
    tier: str
    title: str
    description: str
    status: str
    source_origin: str
    official_url: Optional[str] = None
    verified_source_name: Optional[str] = None
    verified_date: Optional[str] = None
    created_at: datetime
    updated_at: datetime


class ActionUpdateIn(BaseModel):
    status: Literal["pending", "completed", "dismissed"]


class InvestigationSummaryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    case_number: str
    title: str
    description: str
    incident_date: Optional[str] = None
    user_selected_category: Optional[str] = None
    preferred_language: str
    status: str
    ai_status: str = "Not Started"
    incident_classification: Optional[str] = None
    risk_level: Optional[str] = None
    risk_score: Optional[int] = None
    confidence_level: Optional[str] = None
    is_sample_data: bool = False
    is_shared: bool = False
    created_at: datetime
    updated_at: datetime
    analyzed_at: Optional[datetime] = None
    evidence_count: int = 0
    indicator_count: int = 0


class InvestigationDetailOut(InvestigationSummaryOut):
    share_token: Optional[str] = None
    evidence_items: List[EvidenceItemOut] = Field(default_factory=list)
    indicators: List[ExtractedIndicatorOut] = Field(default_factory=list)
    ai_analysis: Optional[AIAnalysisOut] = None
    actions: List[ActionRecommendationOut] = Field(default_factory=list)


class InvestigationListResponse(BaseModel):
    items: List[InvestigationSummaryOut]
    total: int


class InvestigationUpdateIn(BaseModel):
    status: Optional[Literal["Pending", "Under Review", "Resolved"]] = None
    title: Optional[str] = Field(default=None, min_length=3, max_length=200)


class ShareToggleResponse(BaseModel):
    id: str
    is_shared: bool
    share_token: Optional[str] = None
    privacy_note: str

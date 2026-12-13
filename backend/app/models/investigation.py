import uuid
from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    ForeignKey,
    Integer,
    JSON,
    String,
    Text,
)
from sqlalchemy.orm import relationship

from app.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def gen_uuid() -> str:
    return str(uuid.uuid4())


class Investigation(Base):
    """Primary cybersecurity investigation record."""

    __tablename__ = "investigations"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    case_number = Column(String(32), unique=True, nullable=False, index=True)
    title = Column(String(200), nullable=False)
    description = Column(Text, nullable=False)
    incident_date = Column(String(40), nullable=True)
    user_selected_category = Column(String(80), nullable=True)
    preferred_language = Column(String(20), nullable=False, default="English")

    # Investigation workflow status: Pending, Under Review, Resolved
    status = Column(String(32), nullable=False, default="Pending", index=True)
    # AI analysis status: Not Started, Processing, Completed, Unavailable, Failed
    ai_status = Column(String(32), nullable=False, default="Not Started", index=True)

    # AI-assessed fields (copied for fast querying/filtering; null until analyzed)
    incident_classification = Column(String(100), nullable=True, index=True)
    risk_level = Column(String(20), nullable=True, index=True)  # Critical, High, Medium, Low
    risk_score = Column(Integer, nullable=True)  # 0-100
    confidence_level = Column(String(32), nullable=True)

    # Transparency & privacy flags
    is_sample_data = Column(Boolean, nullable=False, default=False)
    is_shared = Column(Boolean, nullable=False, default=False)
    share_token = Column(String(64), unique=True, nullable=True, index=True)

    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)
    analyzed_at = Column(DateTime(timezone=True), nullable=True)

    evidence_items = relationship(
        "EvidenceItem", back_populates="investigation", cascade="all, delete-orphan"
    )
    indicators = relationship(
        "ExtractedIndicator", back_populates="investigation", cascade="all, delete-orphan"
    )
    ai_analysis = relationship(
        "AIAnalysis", back_populates="investigation", uselist=False, cascade="all, delete-orphan"
    )
    actions = relationship(
        "ActionRecommendation", back_populates="investigation", cascade="all, delete-orphan"
    )
    activity_logs = relationship(
        "ActivityLog", back_populates="investigation", cascade="all, delete-orphan"
    )


class EvidenceItem(Base):
    """Metadata and extracted content for uploaded files or submitted text evidence."""

    __tablename__ = "evidence_items"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    investigation_id = Column(
        String(36), ForeignKey("investigations.id", ondelete="CASCADE"), nullable=False, index=True
    )
    original_filename = Column(String(255), nullable=False)
    stored_filename = Column(String(255), nullable=True)  # UUID filename; never served publicly
    mime_type = Column(String(120), nullable=False)
    file_extension = Column(String(20), nullable=False)
    file_size_bytes = Column(Integer, nullable=False, default=0)
    sha256_hash = Column(String(64), nullable=True)

    # image, pdf, txt, eml, audio, text_description
    evidence_type = Column(String(32), nullable=False)
    # extracted, ready_for_multimodal, failed
    extraction_status = Column(String(32), nullable=False, default="extracted")
    extracted_text = Column(Text, nullable=True)
    extraction_notes = Column(Text, nullable=True)
    extraction_metadata = Column(JSON, nullable=True)

    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)

    investigation = relationship("Investigation", back_populates="evidence_items")


class ExtractedIndicator(Base):
    """Extracted observables (URLs, emails, phones, organisations, keywords)."""

    __tablename__ = "extracted_indicators"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    investigation_id = Column(
        String(36), ForeignKey("investigations.id", ondelete="CASCADE"), nullable=False, index=True
    )
    # url, email, phone, organisation, keyword
    indicator_type = Column(String(32), nullable=False, index=True)
    value = Column(String(500), nullable=False, index=True)

    # evidence_direct vs ai_inferred
    source_origin = Column(String(32), nullable=False, default="evidence_direct")
    # unverified (default; we do not fake external threat feed verification)
    verification_status = Column(String(32), nullable=False, default="unverified")
    context_note = Column(Text, nullable=True)

    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)

    investigation = relationship("Investigation", back_populates="indicators")


class AIAnalysis(Base):
    """Structured Gemini AI investigation result stored separately from raw evidence."""

    __tablename__ = "ai_analyses"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    investigation_id = Column(
        String(36),
        ForeignKey("investigations.id", ondelete="CASCADE"),
        nullable=False,
        unique=True,
        index=True,
    )
    model_name = Column(String(100), nullable=False)
    # Not Started, Processing, Completed, Unavailable, Failed
    status = Column(String(32), nullable=False, default="Completed")
    error_message = Column(Text, nullable=True)
    analysis_language = Column(String(20), nullable=False, default="English")

    investigation_summary = Column(Text, nullable=True)
    incident_classification = Column(String(100), nullable=True)
    risk_level = Column(String(20), nullable=True)
    risk_score = Column(Integer, nullable=True)
    confidence_level = Column(String(32), nullable=True)
    risk_explanation = Column(Text, nullable=True)

    suspicious_patterns = Column(JSON, nullable=False, default=list)
    evidence_supporting_findings = Column(JSON, nullable=False, default=list)
    unverified_information = Column(JSON, nullable=False, default=list)
    recommended_reporting_channels = Column(JSON, nullable=False, default=list)
    limitations_and_uncertainty = Column(Text, nullable=True)
    raw_json_valid = Column(Boolean, nullable=False, default=True)

    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)

    investigation = relationship("Investigation", back_populates="ai_analysis")


class ActionRecommendation(Base):
    """Actionable safety recommendations tied to an investigation."""

    __tablename__ = "action_recommendations"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    investigation_id = Column(
        String(36), ForeignKey("investigations.id", ondelete="CASCADE"), nullable=False, index=True
    )
    # immediate, follow_up, reporting
    tier = Column(String(24), nullable=False, index=True)
    title = Column(String(240), nullable=False)
    description = Column(Text, nullable=False)
    # pending, completed, dismissed
    status = Column(String(24), nullable=False, default="pending", index=True)
    # verified_official_source, platform_guidance, ai_generated_recommendation, unverified_source
    source_origin = Column(String(40), nullable=False, default="ai_generated_recommendation")
    official_url = Column(String(500), nullable=True)
    verified_source_name = Column(String(200), nullable=True)
    verified_date = Column(String(32), nullable=True)

    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)

    investigation = relationship("Investigation", back_populates="actions")


class ActivityLog(Base):
    """Audit trail of real platform events."""

    __tablename__ = "activity_logs"

    id = Column(String(36), primary_key=True, default=gen_uuid)
    investigation_id = Column(
        String(36), ForeignKey("investigations.id", ondelete="CASCADE"), nullable=True, index=True
    )
    event_type = Column(String(64), nullable=False)
    message = Column(String(400), nullable=False)
    details = Column(JSON, nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)

    investigation = relationship("Investigation", back_populates="activity_logs")


class UserPreference(Base):
    """Persisted local settings."""

    __tablename__ = "user_preferences"

    id = Column(Integer, primary_key=True, default=1)
    preferred_language = Column(String(20), nullable=False, default="English")
    region = Column(String(40), nullable=False, default="India")
    updated_at = Column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)

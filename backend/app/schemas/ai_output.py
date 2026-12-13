from typing import List, Literal, Optional
from pydantic import BaseModel, Field

INCIDENT_CATEGORIES = (
    "Phishing",
    "Email fraud",
    "SMS fraud",
    "Payment fraud",
    "Identity impersonation",
    "Fake websites",
    "Account compromise",
    "Social engineering",
    "Suspicious attachments",
    "Other cybersecurity incidents",
)

IncidentCategoryLiteral = Literal[
    "Phishing",
    "Email fraud",
    "SMS fraud",
    "Payment fraud",
    "Identity impersonation",
    "Fake websites",
    "Account compromise",
    "Social engineering",
    "Suspicious attachments",
    "Other cybersecurity incidents",
]

RiskLevelLiteral = Literal["Critical", "High", "Medium", "Low"]
ConfidenceLevelLiteral = Literal["High", "Medium", "Low"]
LanguageLiteral = Literal["English", "Hindi"]


class AIExtractedIndicators(BaseModel):
    urls: List[str] = Field(default_factory=list, description="URLs or domains explicitly seen in evidence")
    email_addresses: List[str] = Field(default_factory=list, description="Email addresses explicitly seen in evidence")
    phone_numbers: List[str] = Field(default_factory=list, description="Phone numbers explicitly seen in evidence")
    displayed_organisation_names: List[str] = Field(
        default_factory=list,
        description="Organisation or brand names displayed or claimed in the evidence",
    )
    suspicious_keywords: List[str] = Field(
        default_factory=list,
        description="Urgency, coercion, credential-harvesting, or scam keywords observed in evidence",
    )


class EvidenceSupportingFinding(BaseModel):
    finding: str = Field(description="Specific cybersecurity observation or risk finding")
    supporting_observation: str = Field(description="Exact observation from submitted evidence supporting this finding")
    provenance: Literal["evidence_direct", "ai_inferred"] = Field(
        description="evidence_direct if directly observed in submitted text/files, ai_inferred if analytical interpretation"
    )


class RecommendedReportingChannel(BaseModel):
    channel_name: str = Field(description="Name of official reporting authority or relevant provider")
    when_to_use: str = Field(description="Practical explanation of when and what to report here")
    official_url: Optional[str] = Field(default=None, description="Official portal URL if known with certainty, otherwise null")
    helpline: Optional[str] = Field(default=None, description="Official helpline number if known with certainty, otherwise null")


class AIActionItem(BaseModel):
    title: str = Field(description="Concise imperative action title")
    description: str = Field(description="Clear, practical step-by-step guidance for ordinary users")


class GeminiInvestigationOutput(BaseModel):
    """Strict 15-part structured schema validated against Gemini responses."""

    investigation_summary: str = Field(description="Clear summary of what was submitted and the core threat picture")
    incident_classification: IncidentCategoryLiteral = Field(description="Primary cybersecurity incident category")
    risk_level: RiskLevelLiteral = Field(description="Overall risk level: Critical, High, Medium, or Low")
    risk_score: int = Field(ge=0, le=100, description="Numeric risk score from 0 to 100")
    confidence_level: ConfidenceLevelLiteral = Field(description="Confidence in assessment: High, Medium, or Low")
    risk_explanation: str = Field(description="Transparent reasoning explaining why this risk score and level were assigned")
    extracted_indicators: AIExtractedIndicators = Field(default_factory=AIExtractedIndicators)
    suspicious_patterns: List[str] = Field(
        default_factory=list, description="Specific social engineering, technical, or behavioural patterns detected"
    )
    evidence_supporting_findings: List[EvidenceSupportingFinding] = Field(default_factory=list)
    immediate_safety_recommendations: List[AIActionItem] = Field(default_factory=list)
    follow_up_recommendations: List[AIActionItem] = Field(default_factory=list)
    unverified_information: List[str] = Field(
        default_factory=list,
        description="Claims, identities, domain ownership, or technical facts that could NOT be verified from submitted evidence",
    )
    recommended_reporting_channels: List[RecommendedReportingChannel] = Field(default_factory=list)
    analysis_language: LanguageLiteral = Field(description="Language used for analysis text: English or Hindi")
    limitations_and_uncertainty: str = Field(
        description="Explicit statement of analytical limitations, missing evidence, and why this AI assessment is not definitive proof"
    )

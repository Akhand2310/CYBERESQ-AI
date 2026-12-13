export type Language = "English" | "Hindi";

export type RiskLevel = "Critical" | "High" | "Medium" | "Low";

export type InvestigationStatus = "Pending" | "Under Review" | "Resolved";

export type AIStatus = "Not Started" | "Processing" | "Completed" | "Unavailable" | "Failed";

export const INCIDENT_CATEGORIES = [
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
] as const;

export interface EvidenceItem {
  id: string;
  original_filename: string;
  mime_type: string;
  file_extension: string;
  file_size_bytes: number;
  sha256_hash: string | null;
  evidence_type: string;
  extraction_status: string;
  extracted_text: string | null;
  extraction_notes: string | null;
  extraction_metadata: Record<string, unknown> | null;
  created_at: string;
}

export interface ExtractedIndicator {
  id: string;
  indicator_type: "url" | "email" | "phone" | "organisation" | "keyword" | string;
  value: string;
  source_origin: "evidence_direct" | "ai_inferred" | string;
  verification_status: string;
  context_note: string | null;
  created_at: string;
}

export interface EvidenceSupportingFinding {
  finding: string;
  supporting_observation: string;
  provenance: "evidence_direct" | "ai_inferred";
}

export interface RecommendedReportingChannel {
  channel_name: string;
  when_to_use: string;
  official_url?: string | null;
  helpline?: string | null;
}

export interface AIAnalysis {
  id: string;
  model_name: string;
  status: AIStatus | string;
  error_message: string | null;
  analysis_language: string;
  investigation_summary: string | null;
  incident_classification: string | null;
  risk_level: RiskLevel | null;
  risk_score: number | null;
  confidence_level: string | null;
  risk_explanation: string | null;
  suspicious_patterns: string[];
  evidence_supporting_findings: EvidenceSupportingFinding[];
  unverified_information: string[];
  recommended_reporting_channels: RecommendedReportingChannel[];
  limitations_and_uncertainty: string | null;
  raw_json_valid: boolean;
  created_at: string;
}

export interface ActionRecommendation {
  id: string;
  investigation_id: string;
  tier: "immediate" | "follow_up" | "reporting" | string;
  title: string;
  description: string;
  status: "pending" | "completed" | "dismissed";
  source_origin:
    | "verified_official_source"
    | "platform_guidance"
    | "ai_generated_recommendation"
    | "unverified_source"
    | string;
  official_url: string | null;
  verified_source_name: string | null;
  verified_date: string | null;
  created_at: string;
  updated_at: string;
}

export interface InvestigationSummary {
  id: string;
  case_number: string;
  title: string;
  description: string;
  incident_date: string | null;
  user_selected_category: string | null;
  preferred_language: Language | string;
  status: InvestigationStatus;
  ai_status: AIStatus;
  incident_classification: string | null;
  risk_level: RiskLevel | null;
  risk_score: number | null;
  confidence_level: string | null;
  is_sample_data: boolean;
  is_shared: boolean;
  created_at: string;
  updated_at: string;
  analyzed_at: string | null;
  evidence_count: number;
  indicator_count: number;
}

export interface InvestigationDetail extends InvestigationSummary {
  share_token: string | null;
  evidence_items: EvidenceItem[];
  indicators: ExtractedIndicator[];
  ai_analysis: AIAnalysis | null;
  actions: ActionRecommendation[];
}

export interface InvestigationListResponse {
  items: InvestigationSummary[];
  total: number;
}

export interface ActivityItem {
  id: string;
  investigation_id: string | null;
  event_type: string;
  message: string;
  created_at: string;
}

export interface DashboardStats {
  total_investigations: number;
  high_risk_investigations: number;
  resolved_investigations: number;
  under_review_investigations: number;
  pending_investigations: number;
  sample_count: number;
  real_count: number;
  category_distribution: Record<string, number>;
  risk_distribution: Record<string, number>;
  ai_status_distribution: Record<string, number>;
  recent_investigations: InvestigationSummary[];
  recent_activity: ActivityItem[];
  ai_configured: boolean;
  ai_model: string;
}

export interface ThreatIntelRelatedCase {
  investigation_id: string;
  case_number: string;
  title: string;
  risk_level: RiskLevel | null;
}

export interface ThreatIntelItem {
  indicator_type: string;
  value: string;
  occurrence_count: number;
  source_origins: string[];
  verification_status: string;
  verification_note: string;
  related_investigations: ThreatIntelRelatedCase[];
}

export interface RepeatedPatternItem {
  pattern: string;
  occurrence_count: number;
  related_cases: string[];
}

export interface ThreatIntelResponse {
  indicators: ThreatIntelItem[];
  repeated_patterns: RepeatedPatternItem[];
  total_unique_indicators: number;
  external_feed_status: string;
}

export interface OfficialResource {
  id: string;
  name: string;
  region: string;
  category: string;
  url: string;
  helpline: string | null;
  description: string;
  when_to_use: string;
  verified_source: string;
  verified_date: string;
}

export interface ActionItemWithCase extends ActionRecommendation {
  case_number: string;
  investigation_title: string;
  risk_level: RiskLevel | null;
}

export interface ActionCenterResponse {
  actions: ActionItemWithCase[];
  official_resources: OfficialResource[];
}

export interface SettingsData {
  preferred_language: Language;
  region: string;
  app_name: string;
  app_version: string;
  ai_configured: boolean;
  ai_model: string;
  database_backend: string;
  max_file_size_mb: number;
  max_total_upload_mb: number;
  max_files_per_investigation: number;
  total_investigations_stored: number;
}

export interface HealthData {
  status: "ok" | "degraded";
  database_connected: boolean;
  ai_configured: boolean;
  ai_model: string;
  app_version: string;
  timestamp: string;
}

export interface ShareToggleResponse {
  id: string;
  is_shared: boolean;
  share_token: string | null;
  privacy_note: string;
}

export interface SharedReportData {
  case_number: string;
  title: string;
  status: string;
  ai_status?: string;
  preferred_language: string;
  incident_classification: string | null;
  risk_level: RiskLevel | null;
  risk_score: number | null;
  confidence_level: string | null;
  analyzed_at: string | null;
  is_sample_data: boolean;
  privacy_notice: string;
  ai_analysis: {
    model_name: string | null;
    investigation_summary: string | null;
    risk_explanation: string | null;
    suspicious_patterns: string[];
    unverified_information: string[];
    limitations_and_uncertainty: string | null;
  };
  indicators: Array<{
    indicator_type: string;
    value: string;
    source_origin: string;
    verification_status: string;
  }>;
  actions: Array<{
    tier: string;
    title: string;
    description: string;
    official_url: string | null;
  }>;
}

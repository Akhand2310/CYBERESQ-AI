from types import SimpleNamespace
from app.schemas.ai_output import GeminiInvestigationOutput
from app.services import gemini_service


def _sample_ai_output(language: str = "English") -> GeminiInvestigationOutput:
    return GeminiInvestigationOutput.model_validate(
        {
            "investigation_summary": "The submitted evidence shows an urgent KYC phishing attempt impersonating a bank.",
            "incident_classification": "Phishing",
            "risk_level": "High",
            "risk_score": 84,
            "confidence_level": "High",
            "risk_explanation": "Multiple urgency cues and a non-official domain requesting verification.",
            "extracted_indicators": {
                "urls": ["https://fake-bank-kyc.example.in"],
                "email_addresses": ["support@fake-bank-kyc.example.in"],
                "phone_numbers": ["+91-9988776655"],
                "displayed_organisation_names": ["State Bank Example"],
                "suspicious_keywords": ["urgent", "kyc", "blocked"],
            },
            "suspicious_patterns": [
                "Artificial deadline threatening account suspension",
                "Lookalike domain mismatch",
            ],
            "evidence_supporting_findings": [
                {
                    "finding": "Lookalike KYC verification URL present in message",
                    "supporting_observation": "URL https://fake-bank-kyc.example.in appears in submitted description.",
                    "provenance": "evidence_direct",
                }
            ],
            "immediate_safety_recommendations": [
                {
                    "title": "Do not click the KYC link",
                    "description": "Close the message and access your bank only via its official mobile app.",
                }
            ],
            "follow_up_recommendations": [
                {
                    "title": "Enable multi-factor authentication",
                    "description": "Review recent account logins and enable app-based MFA.",
                }
            ],
            "unverified_information": [
                "Actual registrant or hosting owner of fake-bank-kyc.example.in was not queried.",
            ],
            "recommended_reporting_channels": [
                {
                    "channel_name": "National Cyber Crime Reporting Portal",
                    "when_to_use": "Report phishing or financial fraud incidents in India.",
                    "official_url": "https://cybercrime.gov.in",
                    "helpline": "1930",
                }
            ],
            "analysis_language": language,
            "limitations_and_uncertainty": "Assessment is based solely on user-provided text without live domain checks.",
        }
    )


def test_gemini_structured_analysis_pipeline(test_env, monkeypatch):
    client, test_settings, _ = test_env
    test_settings.gemini_api_key = "test-key-configured-only-for-mock"

    class FakeModels:
        def generate_content(self, model, contents, config):
            return SimpleNamespace(parsed=_sample_ai_output("English"), text="")

    class FakeClient:
        def __init__(self, api_key: str):
            self.models = FakeModels()

    monkeypatch.setattr(gemini_service.genai, "Client", FakeClient)

    res = client.post(
        "/api/investigations",
        data={
            "title": "Bank KYC Phishing SMS",
            "description": "Received SMS saying urgent KYC blocked at https://fake-bank-kyc.example.in",
            "preferred_language": "English",
        },
    )
    assert res.status_code == 201
    body = res.json()
    assert body["status"] == "Pending"
    assert body["ai_status"] == "Completed"
    assert body["risk_level"] == "High"
    assert body["risk_score"] == 84
    assert body["incident_classification"] == "Phishing"
    assert body["ai_analysis"]["status"] == "Completed"
    assert len(body["actions"]) >= 3
    immediate = [a for a in body["actions"] if a["tier"] == "immediate"]
    follow_up = [a for a in body["actions"] if a["tier"] == "follow_up"]
    reporting = [a for a in body["actions"] if a["tier"] == "reporting"]
    assert immediate[0]["source_origin"] == "ai_generated_recommendation"
    assert follow_up[0]["source_origin"] == "ai_generated_recommendation"
    assert reporting[0]["source_origin"] == "verified_official_source"
    assert reporting[0]["official_url"] == "https://cybercrime.gov.in"


def test_gemini_malformed_json_handled_gracefully(test_env, monkeypatch):
    client, test_settings, _ = test_env
    test_settings.gemini_api_key = "test-key-configured-only-for-mock"

    class BrokenModels:
        def generate_content(self, model, contents, config):
            return SimpleNamespace(parsed=None, text="{not valid json at all")

    class BrokenClient:
        def __init__(self, api_key: str):
            self.models = BrokenModels()

    monkeypatch.setattr(gemini_service.genai, "Client", BrokenClient)

    res = client.post(
        "/api/investigations",
        data={
            "title": "Malformed JSON Test",
            "description": "Testing resilience when Gemini returns malformed JSON output.",
        },
    )
    assert res.status_code == 201
    body = res.json()
    assert body["status"] == "Pending"
    assert body["ai_status"] == "Failed"
    assert body["ai_analysis"]["status"] == "Failed"
    assert body["ai_analysis"]["raw_json_valid"] is False

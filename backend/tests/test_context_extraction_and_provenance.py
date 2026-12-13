from types import SimpleNamespace

from app.services import gemini_service
from app.services.indicator_extractor import extract_direct_indicators
from tests.test_gemini_and_validation import _sample_ai_output


def test_negated_otp_and_password_not_flagged_as_indicators():
    text = (
        "A fraudster called claiming to be from my bank, but I did not share my OTP "
        "and never gave them my password or PIN."
    )
    res = extract_direct_indicators(text)
    extracted_keywords = {obs.value for obs in res.observables if obs.indicator_type == "keyword"}
    assert "otp" not in extracted_keywords
    assert "password" not in extracted_keywords
    assert "pin" not in extracted_keywords

    classifications = {(c.keyword, c.classification) for c in res.context_observations}
    assert ("otp", "negated_denial") in classifications
    assert ("password", "negated_denial") in classifications


def test_neutral_mention_of_otp_not_flagged():
    text = "I always keep a strong password and I know banks never ask for an OTP."
    res = extract_direct_indicators(text)
    extracted_keywords = {obs.value for obs in res.observables if obs.indicator_type == "keyword"}
    assert "otp" not in extracted_keywords
    assert "password" not in extracted_keywords


def test_suspicious_request_and_exposure_disclosure_distinguished():
    req_res = extract_direct_indicators(
        "The SMS told me to share my OTP at https://fake-kyc.example.in, but I did not share my password."
    )
    req_map = {obs.value: obs for obs in req_res.observables if obs.indicator_type == "keyword"}
    assert "otp" in req_map
    assert req_map["otp"].context_category == "suspicious_request"
    assert "password" not in req_map

    exp_res = extract_direct_indicators("I accidentally shared my OTP on that phishing form.")
    exp_map = {obs.value: obs for obs in exp_res.observables if obs.indicator_type == "keyword"}
    assert "otp" in exp_map
    assert exp_map["otp"].context_category == "exposure_disclosure"


def test_text_only_investigation_provenance_and_separate_statuses(test_env, monkeypatch):
    client, test_settings, _ = test_env

    # 1. Create investigation without attachments while Gemini is unavailable
    create_res = client.post(
        "/api/investigations",
        data={
            "title": "Negated Credential Phishing Call",
            "description": (
                "Someone called asking for my KYC details, but I did not share my OTP or password. "
                "The link shown was https://unverified-portal.example.org"
            ),
            "preferred_language": "English",
        },
    )
    assert create_res.status_code == 201
    inv = create_res.json()
    inv_id = inv["id"]

    # Investigation status remains Pending; AI status is Unavailable
    assert inv["status"] == "Pending"
    assert inv["ai_status"] == "Unavailable"
    assert len(inv["evidence_items"]) == 0

    # Verify negated OTP/password were NOT added as extracted indicators, while URL WAS extracted
    ind_values = {(i["indicator_type"], i["value"]) for i in inv["indicators"]}
    assert ("url", "https://unverified-portal.example.org") in ind_values
    assert ("keyword", "otp") not in ind_values
    assert ("keyword", "password") not in ind_values

    # Verify Platform Guidance vs Verified Official Source provenance labels
    actions_by_tier = {a["tier"]: a for a in inv["actions"]}
    assert actions_by_tier["immediate"]["source_origin"] == "platform_guidance"
    assert actions_by_tier["follow_up"]["source_origin"] == "platform_guidance"
    assert actions_by_tier["reporting"]["source_origin"] == "verified_official_source"

    # 2. Update Investigation status to Under Review (independent of AI status)
    upd = client.patch(f"/api/investigations/{inv_id}", json={"status": "Under Review"})
    assert upd.status_code == 200
    assert upd.json()["status"] == "Under Review"
    assert upd.json()["ai_status"] == "Unavailable"

    # Filter by independent status and ai_status
    flt1 = client.get("/api/investigations?status=Under+Review&ai_status=Unavailable")
    assert flt1.status_code == 200
    assert flt1.json()["total"] == 1

    # 3. Re-run AI analysis with Gemini configured -> ai_status becomes Completed while status stays Under Review
    test_settings.gemini_api_key = "mock-key"

    class FakeModels:
        def generate_content(self, model, contents, config):
            out = _sample_ai_output("English")
            out.recommended_reporting_channels.append(
                type(out.recommended_reporting_channels[0])(
                    channel_name="Unverified Third-Party Portal",
                    when_to_use="Example unverified URL test",
                    official_url="https://unverified-helper.example.net",
                    helpline=None,
                )
            )
            return SimpleNamespace(parsed=out, text="")

    class FakeClient:
        def __init__(self, api_key: str):
            self.models = FakeModels()

    monkeypatch.setattr(gemini_service.genai, "Client", FakeClient)

    re_res = client.post(f"/api/investigations/{inv_id}/analyze")
    assert re_res.status_code == 200
    re_body = re_res.json()
    assert re_body["status"] == "Under Review"  # Preserved!
    assert re_body["ai_status"] == "Completed"

    origins = {a["title"]: a["source_origin"] for a in re_body["actions"]}
    assert origins["Do not click the KYC link"] == "ai_generated_recommendation"
    assert origins["National Cyber Crime Reporting Portal"] == "verified_official_source"
    assert origins["Unverified Third-Party Portal"] == "unverified_source"

    # 4. Verify PDF generation works cleanly on the updated record
    pdf_res = client.get(f"/api/reports/{inv_id}/pdf")
    assert pdf_res.status_code == 200
    assert pdf_res.content.startswith(b"%PDF-")

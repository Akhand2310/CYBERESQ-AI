from tests.conftest import make_eml_bytes, make_pdf_bytes, make_png_bytes, make_wav_bytes


def test_create_investigation_with_multiformat_evidence_without_api_key(test_env):
    client, _, _ = test_env
    files = [
        ("files", ("screenshot.png", make_png_bytes(), "image/png")),
        ("files", ("notice.pdf", make_pdf_bytes(), "application/pdf")),
        ("files", ("phish.eml", make_eml_bytes(), "message/rfc822")),
        ("files", ("notes.txt", b"Call +91 9811122233 for urgent refund", "text/plain")),
        ("files", ("voicemail.wav", make_wav_bytes(), "audio/wav")),
    ]
    res = client.post(
        "/api/investigations",
        data={
            "title": "Suspicious Bank KYC SMS and Email",
            "description": "Received an urgent KYC message asking me to click http://kyc-check.example.in",
            "preferred_language": "English",
            "user_selected_category": "Phishing",
        },
        files=files,
    )
    assert res.status_code == 201
    body = res.json()
    assert body["case_number"].startswith("CYB-")
    assert body["status"] == "Pending"
    assert body["ai_status"] == "Unavailable"
    assert body["ai_analysis"]["status"] == "Unavailable"
    assert len(body["evidence_items"]) == 5

    # Verify deterministic extraction captured URLs, emails, and phones directly from evidence
    ind_values = {(i["indicator_type"], i["value"], i["source_origin"]) for i in body["indicators"]}
    assert ("url", "http://kyc-check.example.in", "evidence_direct") in ind_values
    assert ("url", "https://verify-login.example.com/kyc", "evidence_direct") in ind_values
    assert ("email", "alerts@fake-support.example.com", "evidence_direct") in ind_values


def test_reject_unsupported_file_type(test_env):
    client, _, _ = test_env
    res = client.post(
        "/api/investigations",
        data={
            "title": "Malicious Executable Attempt",
            "description": "Someone sent me this executable installer attachment.",
        },
        files=[("files", ("payload.exe", b"MZfakebinary", "application/octet-stream"))],
    )
    assert res.status_code == 400
    assert "Unsupported file type" in res.json()["detail"]


def test_reject_oversized_file(test_env):
    client, _, _ = test_env
    oversized = b"A" * (1024 * 1024 + 100)  # > 1 MB test limit
    res = client.post(
        "/api/investigations",
        data={
            "title": "Large File Test",
            "description": "Testing per-file upload limit enforcement.",
        },
        files=[("files", ("huge.txt", oversized, "text/plain"))],
    )
    assert res.status_code == 400
    assert "exceeds" in res.json()["detail"]


def test_handle_corrupted_pdf_and_image_gracefully(test_env):
    client, _, _ = test_env
    res = client.post(
        "/api/investigations",
        data={
            "title": "Corrupted Evidence Resilience",
            "description": "Uploading corrupted PDF and PNG bytes to verify graceful fallback.",
        },
        files=[
            ("files", ("broken.pdf", b"%PDF-1.4 corrupted garbage bytes", "application/pdf")),
            ("files", ("broken.png", b"not a real png", "image/png")),
        ],
    )
    assert res.status_code == 201
    items = res.json()["evidence_items"]
    assert len(items) == 2
    assert all(item["extraction_status"] == "failed" for item in items)

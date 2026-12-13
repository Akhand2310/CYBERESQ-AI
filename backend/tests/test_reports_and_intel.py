def test_crud_threat_intel_actions_and_pdf_report(test_env):
    client, test_settings, _ = test_env

    # Create investigation
    create_res = client.post(
        "/api/investigations",
        data={
            "title": "Fake Courier Payment Link",
            "description": "Received SMS from +919900112233 with link https://parcel-fee.example.com and email help@parcel-fee.example.com",
            "preferred_language": "Hindi",
        },
    )
    assert create_res.status_code == 201
    inv = create_res.json()
    inv_id = inv["id"]

    # List & search
    list_res = client.get("/api/investigations?q=Courier")
    assert list_res.status_code == 200
    assert list_res.json()["total"] == 1

    # Threat Intel aggregation
    intel_res = client.get("/api/threat-intel")
    assert intel_res.status_code == 200
    intel_body = intel_res.json()
    assert intel_body["total_unique_indicators"] >= 2
    assert all(item["verification_status"] == "unverified" for item in intel_body["indicators"])

    # Action center & toggle action status
    actions_res = client.get("/api/actions")
    assert actions_res.status_code == 200
    actions_body = actions_res.json()
    assert len(actions_body["official_resources"]) >= 4
    first_action_id = actions_body["actions"][0]["id"]
    patch_act = client.patch(f"/api/actions/{first_action_id}", json={"status": "completed"})
    assert patch_act.status_code == 200
    assert patch_act.json()["status"] == "completed"

    # PDF Report generation
    pdf_res = client.get(f"/api/reports/{inv_id}/pdf")
    assert pdf_res.status_code == 200
    assert pdf_res.headers["content-type"] == "application/pdf"
    assert pdf_res.content.startswith(b"%PDF-")

    # Share token generation (excludes raw evidence items)
    share_res = client.post(f"/api/reports/{inv_id}/share?enable=true")
    assert share_res.status_code == 200
    token = share_res.json()["share_token"]
    shared_res = client.get(f"/api/reports/shared/{token}")
    assert shared_res.status_code == 200
    assert "evidence_items" not in shared_res.json()

    # Update status to Under Review and then Resolved independently of AI status
    upd_review = client.patch(f"/api/investigations/{inv_id}", json={"status": "Under Review"})
    assert upd_review.status_code == 200
    assert upd_review.json()["status"] == "Under Review"
    assert upd_review.json()["ai_status"] == "Unavailable"

    upd_res = client.patch(f"/api/investigations/{inv_id}", json={"status": "Resolved"})
    assert upd_res.status_code == 200
    assert upd_res.json()["status"] == "Resolved"
    assert upd_res.json()["ai_status"] == "Unavailable"

    # Settings get & patch
    set_res = client.patch("/api/settings", json={"preferred_language": "Hindi"})
    assert set_res.status_code == 200
    assert set_res.json()["preferred_language"] == "Hindi"

    # Delete investigation
    del_res = client.delete(f"/api/investigations/{inv_id}")
    assert del_res.status_code == 200
    assert del_res.json()["deleted"] is True
    assert not (test_settings.storage_path / inv_id).exists()

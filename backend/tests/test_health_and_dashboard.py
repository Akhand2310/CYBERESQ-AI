def test_health_endpoint(test_env):
    client, _, _ = test_env
    res = client.get("/api/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"
    assert body["database_connected"] is True
    assert body["ai_configured"] is False
    assert body["ai_model"] == "gemini-2.5-flash"


def test_empty_dashboard_stats(test_env):
    client, _, _ = test_env
    res = client.get("/api/dashboard")
    assert res.status_code == 200
    body = res.json()
    assert body["total_investigations"] == 0
    assert body["high_risk_investigations"] == 0
    assert body["resolved_investigations"] == 0
    assert body["pending_investigations"] == 0
    assert body["recent_investigations"] == []
    assert body["recent_activity"] == []
    assert body["ai_configured"] is False

from fastapi.testclient import TestClient
from retrieval_api.main import app

client = TestClient(app)


def test_healthz() -> None:
    res = client.get("/healthz")
    assert res.status_code == 200
    assert res.json() == {"ok": True, "service": "retrieval-api"}


def test_retrieve_contract() -> None:
    res = client.post(
        "/v1/retrieve",
        json={"tenant_id": "0198c7a0-0000-7000-8000-000000000a01", "query": "menu?"},
    )
    assert res.status_code == 200
    body = res.json()
    assert body == {"chunks": [], "entities": [], "confidence": 0.0}


def test_retrieve_requires_tenant_id() -> None:
    res = client.post("/v1/retrieve", json={"query": "menu?"})
    assert res.status_code == 422

import os
import time

os.environ["DATABASE_URL"] = "sqlite:////tmp/casely_test.db"
os.environ["GROK_API_KEY"] = "test-key"
if os.path.exists("/tmp/casely_test.db"):
    os.remove("/tmp/casely_test.db")

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app import llm  # noqa: E402
from app.main import app  # noqa: E402

H = {"X-Casely-Client": "web"}

DOC = """INCIDENT REPORT REF-77
On 3 March 2026 at 14:05 Priya Nair transferred Rs 2,50,000 from account ending 5511 to account ending 7720 held by Arjun Mehta.
At 14:20 phone +91 98100 00001 (registered to Arjun Mehta) called +91 98100 00002 for 64 seconds."""

EXTRACTION = {
    "document": {"kind": "Incident report", "ref": "REF-77", "summary": "Transfer and a call on 3 March."},
    "entities": [
        {"label": "Priya Nair", "type": "person", "role": "Payer", "note": "", "owner": "", "aliases": []},
        {"label": "Arjun Mehta", "type": "person", "role": "Account holder", "note": "", "owner": "", "aliases": []},
        {"label": "account ending 7720", "type": "account", "role": "Receiving account", "note": "", "owner": "Arjun Mehta", "aliases": []},
        {"label": "Invented Person", "type": "person", "role": "", "note": "", "owner": "", "aliases": []},
    ],
    "links": [
        {"source": "Priya Nair", "target": "account ending 7720", "type": "transfer", "label": "₹2,50,000", "amount": 250000,
         "occurred_at": "2026-03-03T14:05", "duration_seconds": None, "basis": "Report", "caveat": "", "classification": "documented",
         "quote": "Priya Nair transferred Rs 2,50,000 from account ending 5511"},
        {"source": "Priya Nair", "target": "Arjun Mehta", "type": "association", "label": "fake", "amount": None,
         "occurred_at": None, "duration_seconds": None, "basis": "", "caveat": "", "classification": "documented",
         "quote": "they planned it together over dinner"},
    ],
    "events": [
        {"at": "2026-03-03T14:05", "end": None, "category": "financial", "title": "Transfer of ₹2,50,000", "detail": "",
         "entities": ["Priya Nair"], "basis": "record", "quote": "On 3 March 2026 at 14:05 Priya Nair transferred"},
        {"at": "2026-03-03T14:20", "end": None, "category": "communication", "title": "Call, 64 seconds", "detail": "",
         "entities": [], "basis": "record", "quote": "called +91 98100 00002 for 64 seconds"},
    ],
}


def fake_chat(system, user, max_tokens=0):
    if "evidence analyst" in system:
        return EXTRACTION
    if "case brief" in system:
        return {"summary": "A transfer was reported.", "findings": [{"text": "A ₹2,50,000 transfer at 14:05.", "docs": ["D1", "D99"]}], "open_questions": ["Who authorised it?"]}
    return {"answer": "The transfer was ₹2,50,000.", "facts": ["Transfer at 14:05 (D1)"], "inferences": [],
            "citations": [{"doc": "D1", "excerpt": "Priya Nair transferred Rs 2,50,000 from account ending 5511"},
                          {"doc": "D1", "excerpt": "this sentence is not in the document at all anywhere"}],
            "limitations": "None."}


@pytest.fixture(scope="module")
def client():
    llm.chat_json = fake_chat
    import app.ingest as ingest
    ingest.llm.chat_json = fake_chat
    with TestClient(app) as c:
        yield c


def register(c, email="officer@example.com"):
    return c.post("/api/auth/register", json={"name": "Officer", "email": email, "password": "correct horse battery"}, headers=H)


def test_csrf_header_required(client):
    r = client.post("/api/auth/login", json={"email": "a@b.co", "password": "x"})
    assert r.status_code == 403


def test_register_login_and_sample_case(client):
    r = register(client)
    assert r.status_code == 201, r.text
    assert "password" not in r.text
    assert client.get("/api/auth/me").json()["user"]["email"] == "officer@example.com"
    cases = client.get("/api/cases").json()["cases"]
    assert len(cases) == 1 and cases[0]["is_sample"]
    full = client.get(f"/api/cases/{cases[0]['id']}").json()
    assert len(full["documents"]) == 6 and len(full["entities"]) == 15 and len(full["events"]) == 17
    assert register(client).status_code == 409
    client.post("/api/auth/logout", headers=H)
    assert client.get("/api/auth/me").status_code == 401
    bad = client.post("/api/auth/login", json={"email": "officer@example.com", "password": "wrong password!"}, headers=H)
    assert bad.status_code == 401
    ok = client.post("/api/auth/login", json={"email": "officer@example.com", "password": "correct horse battery"}, headers=H)
    assert ok.status_code == 200


def test_weak_password_rejected(client):
    r = client.post("/api/auth/register", json={"name": "x", "email": "weak@example.com", "password": "short"}, headers=H)
    assert r.status_code == 422


def test_upload_extract_ask_and_audit(client):
    case = client.post("/api/cases", json={"title": "Test case"}, headers=H).json()["case"]
    files = [("files", ("report.txt", DOC.encode(), "text/plain")), ("files", ("bad.exe", b"MZ", "application/octet-stream"))]
    r = client.post(f"/api/cases/{case['id']}/documents", files=files, headers=H)
    assert r.status_code == 201, r.text
    body = r.json()
    assert len(body["documents"]) == 1 and len(body["skipped"]) == 1
    doc = body["documents"][0]
    assert len(doc["sha256"]) == 64
    for _ in range(50):
        full = client.get(f"/api/cases/{case['id']}").json()
        if full["documents"][0]["status"] not in ("queued", "processing"):
            break
        time.sleep(0.1)
    d = full["documents"][0]
    assert d["status"] == "ready", d
    labels = {e["label"] for e in full["entities"]}
    assert "Priya Nair" in labels and "Invented Person" not in labels
    assert any(l["type"] == "transfer" and l["amount"] == 250000 for l in full["links"])
    assert not any(l["label"] == "fake" for l in full["links"])
    assert any(l["type"] == "ownership" for l in full["links"])
    assert len(full["events"]) == 2
    assert full["case"]["brief"]["findings"][0]["docs"] == ["D1"]

    dup = client.post(f"/api/cases/{case['id']}/documents", files=[("files", ("copy.txt", DOC.encode(), "text/plain"))], headers=H).json()
    assert dup["documents"] == [] and "Already in this case" in dup["skipped"][0]["reason"]

    a = client.post(f"/api/cases/{case['id']}/ask", json={"question": "How much was transferred?"}, headers=H).json()
    assert a["answer"] and len(a["citations"]) == 1

    dl = client.get(f"/api/cases/{case['id']}/documents/{doc['id']}/download")
    assert dl.content == DOC.encode() and dl.headers["x-content-sha256"] == doc["sha256"]

    act = client.get(f"/api/cases/{case['id']}/activity").json()
    assert act["verification"]["intact"] and act["verification"]["count"] >= 4

    from app.db import SessionLocal
    from app.models import AuditEntry
    with SessionLocal() as db:
        e = db.query(AuditEntry).filter(AuditEntry.case_id == case["id"]).order_by(AuditEntry.id).first()
        e.target = "tampered"
        db.commit()
    assert client.get(f"/api/cases/{case['id']}/activity").json()["verification"]["intact"] is False

    assert client.delete(f"/api/cases/{case['id']}/documents/{doc['id']}", headers=H).status_code == 200
    full = client.get(f"/api/cases/{case['id']}").json()
    assert full["links"] == [] and full["events"] == []


def test_other_users_cannot_see_cases(client):
    mine = client.get("/api/cases").json()["cases"][0]["id"]
    client.post("/api/auth/logout", headers=H)
    register(client, "second@example.com")
    assert client.get(f"/api/cases/{mine}").status_code == 404
    assert client.delete(f"/api/cases/{mine}", headers=H).status_code == 404


def test_login_rate_limit(client):
    codes = [client.post("/api/auth/login", json={"email": "x@example.com", "password": "nope nope nope"}, headers=H).status_code for _ in range(10)]
    assert 429 in codes


def test_delete_account(client):
    r = client.post("/api/auth/delete-account", json={"password": "correct horse battery"}, headers=H)
    assert r.status_code == 200
    assert client.get("/api/auth/me").status_code == 401

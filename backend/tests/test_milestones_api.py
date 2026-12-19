"""Milestones API: extracted milestones are saved, and edits re-run monitoring."""
from fastapi.testclient import TestClient

from backend.main import app

SCHEDULE = b"""PROJECT SCHEDULE AND MILESTONES
Project Name: Test Tower
Commencement Date: 2026-01-01
Scheduled Completion Date: 2028-12-31
Milestone ID | Milestone Description | Scheduled Date (Baseline) | Status for Testing
M-01 | Foundation Works Completion | 2026-03-31 | Completed
M-02 | Structural Frame Completion | 2026-06-30 | Delayed (Actual: 2026-07-20)
M-03 | Handover | 2028-12-31 | On Track
"""


def _upload(client):
    res = client.post("/api/upload", data={"project_title": "Test Tower"},
                      files={"files": ("schedule.txt", SCHEDULE, "text/plain")})
    assert res.status_code == 200, res.text
    return res.json()["project_id"]


def test_extracted_milestones_saved_and_editable():
    client = TestClient(app)
    pid = _upload(client)

    ms = client.get(f"/api/milestones/{pid}").json()["milestones"]
    assert [m["milestone_id"] for m in ms] == ["M-01", "M-02", "M-03"]
    m02 = ms[1]
    assert m02["planned_end_date"] == "2026-06-30" and m02["actual_end_date"] == "2026-07-20"

    project = client.get(f"/api/projects/{pid}").json()
    delays = project["monitoring_results"]["delay_alerts"]
    assert any(a.get("milestone_id") == "M-02" for a in delays)

    # Record that M-02 actually finished on time → its delay alert disappears
    res = client.patch(f"/api/milestones/{pid}/M-02", json={"actual_end_date": "2026-06-30", "status": "completed"})
    assert res.status_code == 200, res.text
    project = client.get(f"/api/projects/{pid}").json()
    delays = project["monitoring_results"]["delay_alerts"]
    assert not any(a.get("milestone_id") == "M-02" for a in delays)


def test_add_milestone_validates_status_and_project():
    client = TestClient(app)
    pid = _upload(client)
    ok = client.post("/api/milestones", json={"project_id": pid, "title": "Roof", "due_date": "2027-01-31"})
    assert ok.status_code == 200
    assert client.post("/api/milestones", json={"project_id": pid, "title": "X", "due_date": "2027-01-31",
                                                "status": "bogus"}).status_code == 400
    assert client.post("/api/milestones", json={"project_id": "nope", "title": "X",
                                                "due_date": "2027-01-31"}).status_code == 404
    assert client.patch(f"/api/milestones/{pid}/missing", json={"status": "completed"}).status_code == 404

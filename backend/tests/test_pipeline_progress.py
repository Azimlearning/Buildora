"""Live pipeline progress reported to the SSE stream (backend/api/upload.py)."""
from unittest.mock import patch

from backend.api import upload


def test_upload_runs_pipeline_and_reports_every_agent():
    from fastapi.testclient import TestClient
    from backend.main import app

    text = b"Contractor: Skyline Builders Sdn Bhd\nCIDB Grade: G7\nContract value RM 4,500,000\nLaporan TIA"
    # TestClient runs the background pipeline before returning
    res = TestClient(app).post(
        "/api/upload",
        data={"project_title": "Progress Test"},
        files={"files": ("Pasted_Text.txt", text, "text/plain")},
    )
    assert res.status_code == 200, res.text
    job = upload.job_tracker[res.json()["job_id"]]

    assert job["status"] == "complete", job.get("error")
    logs = [e["log"] for e in job["agent_logs"]]
    failures = ("could not run", "check failed", "not generated", "processed, ", "error")
    assert not any(f in line.lower() for line in logs for f in failures), logs
    # Agents finish in graph order and each one is marked done
    assert job["agents_done"] == ["A", "B", "D", "C", "E"]
    by_agent = {}
    for entry in job["agent_logs"]:
        by_agent.setdefault(entry["agent"], []).append(entry["log"])
    assert set(by_agent) == {"A", "B", "C", "D", "E"}
    # Lines describe real results, e.g. the compliance score
    assert any(line.startswith("Compliance score:") for line in by_agent["C"])
    # Telegram is not configured in tests, and the log says so instead of claiming success
    assert not any("Telegram summary sent" in line for line in by_agent["D"])


def test_project_saved_before_completion(tmp_path):
    doc = tmp_path / "plan.txt"
    doc.write_text("Project schedule")
    seen_status = {}

    from backend.core.firebase_client import FirestoreClient
    original = FirestoreClient.update_project

    async def spy(self, project_id, data):
        if data.get("status") == "processed":
            seen_status["at_save"] = upload.job_tracker["job-order"]["status"]
        return await original(self, project_id, data)

    with patch.object(FirestoreClient, "update_project", spy):
        upload.run_orchestrator_background("test-order", [str(doc)], "job-order")

    assert seen_status["at_save"] == "running"
    assert upload.job_tracker["job-order"]["status"] == "complete"


def test_failure_is_reported(tmp_path):
    with patch("backend.agents.orchestrator.create_buildora_graph", side_effect=RuntimeError("boom")):
        upload.run_orchestrator_background("test-fail", [str(tmp_path / "x.pdf")], "job-fail")
    job = upload.job_tracker["job-fail"]
    assert job["status"] == "failed"
    assert any("boom" in e["log"] for e in job["agent_logs"])


def test_stream_does_not_expose_server_paths():
    from fastapi.testclient import TestClient
    from backend.main import app

    client = TestClient(app)
    res = client.post("/api/upload", data={"project_title": "Leak Test"},
                      files={"files": ("plan.txt", b"Project schedule", "text/plain")})
    body = client.get(f"/api/agent-stream/{res.json()['job_id']}").text
    assert "pipeline_complete" in body
    assert "file_path" not in body and "storage_urls" not in body and "AppData" not in body

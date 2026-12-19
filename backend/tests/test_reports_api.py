"""Reports tab: files come from Agent E's generators, with real metadata."""
from fastapi.testclient import TestClient

from backend.main import app


def test_generate_and_download_reports():
    client = TestClient(app)
    res = client.post("/api/upload", data={"project_title": "Report Test"},
                      files={"files": ("contract.txt", b"Contractor: ABC Sdn Bhd\nCIDB Grade: G7\nContract value RM 1,000,000",
                                       "text/plain")})
    pid = res.json()["project_id"]

    assert client.get(f"/api/reports/{pid}").json()["pdf"]["status"] == "queued"
    assert client.post(f"/api/reports/{pid}/generate").status_code == 200

    status = client.get(f"/api/reports/{pid}").json()
    assert status["pdf"]["status"] == "ready" and status["xlsx"]["status"] == "ready"
    assert status["pdf"]["file_size"].endswith("KB") or status["pdf"]["file_size"].endswith("MB")

    pdf = client.get(f"/api/reports/{pid}/download/pdf")
    assert pdf.status_code == 200 and pdf.content.startswith(b"%PDF")
    xlsx = client.get(f"/api/reports/{pid}/download/xlsx")
    assert xlsx.status_code == 200 and xlsx.content[:2] == b"PK"  # xlsx is a zip

    assert client.post("/api/reports/missing/generate").status_code == 404

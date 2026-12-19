import pytest
from backend.agents.orchestrator import run_pipeline

@pytest.mark.asyncio
async def test_full_pipeline(tmp_path):
    # Dummy input file lives in pytest's temp dir so the repo root stays clean
    doc_path = tmp_path / "test_project_plan.pdf"
    doc_path.write_text("Dummy PDF content for testing")

    test_docs = [
        {"filename": "test_project_plan.pdf", "size": 1024000, "file_path": str(doc_path)}
    ]

    result = await run_pipeline("test-project-integration", test_docs)

    assert "extracted_fields" in result
    assert "alerts" in result
    assert "compliance_score" in result
    assert "reports" in result
    assert isinstance(result["alerts"], list)

from fastapi import APIRouter, HTTPException
from backend.core.firebase_client import get_firestore_client

router = APIRouter()

@router.get("/compliance/{project_id}")
async def get_compliance(project_id: str):
    """Agent C's compliance result for a project (categories rebuilt from the stored gaps)."""
    from backend.agents.agent_c.compliance import ComplianceResult

    db = get_firestore_client()
    project = await db.get_project(project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    stored = project.get("compliance_score")
    if not stored or not isinstance(stored, dict) or stored.get("status") == "error":
        # Agent C has not run (or failed): say so instead of showing a sample checklist
        return {
            "project_id": project_id,
            "available": False,
            "note": "Compliance hasn't been checked yet. Upload documents to run the agents.",
        }

    gaps = stored.get("gaps", [])
    # Rebuild so older records also get the current checklist grouping
    result = ComplianceResult(score=stored.get("score", 0), status=stored.get("status", "warning"),
                              gaps=gaps, stage=stored.get("stage", ""))
    return {
        "project_id": project_id,
        "available": True,
        "score": round(stored.get("score", 0)),
        "status": stored.get("status", "warning"),
        "gaps": gaps,
        "categories": result.to_dict()["categories"],
        "contractor_issues": stored.get("contractor_issues", []),
    }

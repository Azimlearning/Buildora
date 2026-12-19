from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional
import uuid
from backend.core.firebase_client import get_firestore_client

router = APIRouter()

_STATUSES = {"not_started", "in_progress", "delayed", "completed"}


class MilestoneCreate(BaseModel):
    project_id: str
    title: str
    due_date: str
    planned_start_date: Optional[str] = None
    actual_start_date: Optional[str] = None
    actual_end_date: Optional[str] = None
    status: str = "not_started"
    budget_allocated: float = 0.0
    budget_spent: float = 0.0


class MilestoneUpdate(BaseModel):
    title: Optional[str] = None
    due_date: Optional[str] = None
    actual_end_date: Optional[str] = None
    status: Optional[str] = None
    budget_allocated: Optional[float] = None
    budget_spent: Optional[float] = None


async def _refresh_monitoring(db, project_id: str) -> dict:
    """Re-run Agent B so alerts and the health score reflect the new schedule."""
    from backend.agents.agent_b.agent import AgentB

    result = await AgentB(firestore_client=db).run_monitoring(project_id=project_id)
    await db.update_project(project_id, {"monitoring_results": result})
    return result


async def _get_project(db, project_id: str) -> dict:
    project = await db.get_project(project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    return project


@router.post("/milestones")
async def add_milestone(milestone: MilestoneCreate):
    if milestone.status not in _STATUSES:
        raise HTTPException(status_code=400, detail=f"status must be one of {sorted(_STATUSES)}")
    db = get_firestore_client()
    project = await _get_project(db, milestone.project_id)

    milestone_data = {
        "milestone_id": str(uuid.uuid4()),
        "name": milestone.title,
        "planned_start_date": milestone.planned_start_date,
        "planned_end_date": milestone.due_date,
        "actual_start_date": milestone.actual_start_date,
        "actual_end_date": milestone.actual_end_date,
        "status": milestone.status,
        "budget_allocated": milestone.budget_allocated,
        "budget_spent": milestone.budget_spent,
    }

    milestones = list(project.get("milestones", []))
    milestones.append(milestone_data)
    await db.update_project(milestone.project_id, {"milestones": milestones})
    monitoring = await _refresh_monitoring(db, milestone.project_id)

    return {"status": "success", "milestone": milestone_data, "alerts": monitoring.get("total_alerts", 0)}


@router.patch("/milestones/{project_id}/{milestone_id}")
async def update_milestone(project_id: str, milestone_id: str, changes: MilestoneUpdate):
    if changes.status is not None and changes.status not in _STATUSES:
        raise HTTPException(status_code=400, detail=f"status must be one of {sorted(_STATUSES)}")
    db = get_firestore_client()
    project = await _get_project(db, project_id)

    milestones = list(project.get("milestones", []))
    target = next((m for m in milestones if m.get("milestone_id") == milestone_id), None)
    if target is None:
        raise HTTPException(status_code=404, detail="Milestone not found")

    field_map = {"title": "name", "due_date": "planned_end_date"}
    for key, value in changes.model_dump(exclude_unset=True).items():
        target[field_map.get(key, key)] = value

    await db.update_project(project_id, {"milestones": milestones})
    monitoring = await _refresh_monitoring(db, project_id)

    return {"status": "success", "milestone": target, "alerts": monitoring.get("total_alerts", 0)}


@router.get("/milestones/{project_id}")
async def get_milestones(project_id: str):
    db = get_firestore_client()
    project = await _get_project(db, project_id)
    return {"project_id": project_id, "milestones": project.get("milestones", [])}

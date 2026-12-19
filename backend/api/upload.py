from fastapi import APIRouter, UploadFile, File, HTTPException, Form, BackgroundTasks
from typing import List, Optional, Dict, Any
import asyncio
import os
import re
import shutil
import uuid
from backend.core.clock import utc_now
from pathlib import Path

router = APIRouter()

# Project IDs are UUIDs / Firestore IDs; anything else could escape uploads/
_SAFE_PROJECT_ID = re.compile(r"^[A-Za-z0-9_-]{1,64}$")

# In-memory job tracker for SSE streaming
job_tracker: Dict[str, Dict[str, Any]] = {}


# Graph node → agent letter used by the SSE stream / frontend
_NODE_AGENT = {"agent_a": "A", "agent_b": "B", "agent_c": "C", "agent_d": "D", "agent_e": "E"}

# What each agent is doing while it runs (shown when it starts)
_NODE_START = {
    "agent_a": "Parsing documents and extracting project fields...",
    "agent_b": "Checking schedule delays and cost variance...",
    "agent_d": "Preparing notifications...",
    "agent_c": "Scoring documents against the CIDB / DBKL checklist...",
    "agent_e": "Generating PDF report and XLSX cost tracker...",
}


def _node_report(node: str, state: Dict[str, Any], new_errors: List[str]) -> List[str]:
    """Log lines describing what an agent actually produced."""
    lines: List[str] = []

    if node == "agent_a":
        out = state.get("extracted_fields") or {}
        ok = out.get("documents_processed", 0)
        failed = out.get("documents_failed", 0)
        entries = out.get("extracted_fields", []) if isinstance(out, dict) else []
        methods = {e.get("fields", {}).get("_extraction_method") for e in entries if e.get("fields")}
        for e in entries:
            if e.get("error"):
                lines.append(f"[!] {e.get('filename')}: {e['error']}")
            elif e.get("fields"):
                n = sum(1 for k, v in e["fields"].items() if not k.startswith("_") and v not in (None, "", [], 0))
                lines.append(f"{e.get('filename')}: {n} field(s) extracted")
        if methods == {"heuristic_fallback"}:
            lines.append("Used rule-based extraction (GLM fallback mode)")
        elif methods:
            lines.append("Fields extracted with Z.AI GLM")
        lines.append(f"[OK] {ok} document(s) processed" + (f", {failed} failed" if failed else ""))

    elif node == "agent_b":
        mon = state.get("monitoring_results") or {}
        alerts = state.get("alerts") or []
        if mon.get("status") == "failed":
            lines.append("[!] Monitoring could not run")
        elif alerts:
            critical = mon.get("critical_alerts", 0)
            lines.append(f"{len(alerts)} alert(s) raised" + (f", {critical} critical" if critical else ""))
            for a in alerts[:3]:
                lines.append(f"[!] {a.get('message') or a.get('title') or a.get('type', 'alert')}")
        else:
            lines.append("No schedule delays or cost overruns detected")
        lines.append("[OK] Monitoring complete")

    elif node == "agent_d":
        res = state.get("notification_results") or {}
        total = res.get("total_alerts", state.get("notifications_sent", 0))
        if total:
            lines.append(f"{res.get('saved_to_firestore', total)} notification(s) saved for the project")
            if res.get("telegram_sent"):
                lines.append("Telegram summary sent")
            elif any("not configured" in e for e in res.get("errors", [])):
                lines.append("Telegram not configured — skipped")
            else:
                lines.append("[!] Telegram message failed")
        else:
            lines.append("No alerts to send")
        lines.append("[OK] Notifications done")

    elif node == "agent_c":
        comp = state.get("compliance_score") or {}
        score = comp.get("score")
        if comp.get("status") == "error":
            lines.append("[!] Compliance check failed")
        else:
            if isinstance(score, (int, float)):
                lines.append(f"Compliance score: {round(score)}/100 ({comp.get('status', 'unknown')})")
            gaps = comp.get("gaps") or []
            if gaps:
                lines.append(f"{len(gaps)} missing document(s)")
                for g in gaps[:3]:
                    lines.append(f"[!] {g.get('description_en', str(g))}")
        lines.append("[OK] Compliance check complete")

    elif node == "agent_e":
        reports = state.get("reports") or {}
        for key, label in (("pdf", "PDF project report"), ("xlsx", "XLSX cost tracker")):
            lines.append(f"[OK] {label} generated" if reports.get(key) else f"[!] {label} not generated")

    for err in new_errors[:3]:
        if node == "agent_d" and err.startswith("Telegram"):
            continue  # already summarised above
        if not any(err in line for line in lines):
            lines.append(f"[!] {err}")
    return lines


async def _run_pipeline_with_progress(project_id: str, documents: List[dict], job_id: str, emit) -> Dict[str, Any]:
    """Run the LangGraph pipeline, reporting each agent's real result as it finishes."""
    from backend.agents.orchestrator import PIPELINE_ORDER, create_buildora_graph, initial_state

    state: Dict[str, Any] = dict(initial_state(project_id, documents))
    graph = create_buildora_graph()

    def begin(node: str):
        letter = _NODE_AGENT[node]
        step = PIPELINE_ORDER.index(node)
        job_tracker[job_id].update({
            "current_agent": letter,
            "progress": 5 + int(90 * step / len(PIPELINE_ORDER)),
            "message": f"Agent {letter}: {_NODE_START[node]}",
        })
        emit(letter, _NODE_START[node])

    # Recording-only pacing (default 0): when the hosted demo is recorded, a short pause as each
    # agent starts lets visitors watch them work in turn. Results are unaffected.
    step_delay = float(os.getenv("BUILDORA_DEMO_STEP_DELAY", "0") or 0)

    begin(PIPELINE_ORDER[0])
    if step_delay:
        await asyncio.sleep(step_delay)
    errors_seen = 0
    async for update in graph.astream(state, stream_mode="updates"):
        for node, node_state in update.items():
            if node not in _NODE_AGENT:
                continue
            if node_state:
                state.update(node_state)
            errors = state.get("errors") or []
            for line in _node_report(node, state, errors[errors_seen:]):
                emit(_NODE_AGENT[node], line)
            errors_seen = len(errors)
            job_tracker[job_id].setdefault("agents_done", []).append(_NODE_AGENT[node])
            idx = PIPELINE_ORDER.index(node)
            if idx + 1 < len(PIPELINE_ORDER):
                begin(PIPELINE_ORDER[idx + 1])
                if step_delay:
                    await asyncio.sleep(step_delay)
    return state


def run_orchestrator_background(project_id: str, file_paths: List[str], job_id: str):
    """Background task: run the agent pipeline and stream each agent's real progress."""

    def emit(agent: str, log: str):
        """Append a log entry for an agent"""
        logs = job_tracker[job_id].setdefault("agent_logs", [])
        logs.append({"agent": agent, "log": log, "idx": len(logs)})

    try:
        # Initialise job
        job_tracker[job_id] = {
            "status": "running",
            "current_agent": "A",
            "current_file": Path(file_paths[0]).name if file_paths else None,
            "progress": 5,
            "message": "Starting pipeline",
            "agent_logs": [],
            "agents_done": [],
        }

        from backend.core.firebase_client import get_firestore_client

        documents = [{"file_path": fp, "filename": Path(fp).name,
                      "uploaded_at": utc_now().isoformat()} for fp in file_paths]

        result = asyncio.run(_run_pipeline_with_progress(project_id, documents, job_id, emit))

        # Save results to the project BEFORE reporting completion, so the
        # frontend's refresh on "pipeline_complete" sees the new data.
        try:
            db = get_firestore_client()
            updates = {"status": "processed"}
            for key in ("compliance_score", "monitoring_results", "reports"):
                if result.get(key):
                    updates[key] = result[key]
            asyncio.run(db.update_project(project_id, updates))
        except Exception as ex:
            print(f"[Upload] Final status update failed (non-fatal): {ex}")

        job_tracker[job_id].update({
            "status": "complete",
            "progress": 100,
            "message": "Pipeline finished",
            "result": result
        })

    except Exception as e:
        job = job_tracker.setdefault(job_id, {"agent_logs": []})
        emit(job.get("current_agent", "A"), f"⚠ Error: {str(e)}")  # log before flagging failure
        job.update({
            "status": "failed",
            "progress": 0,
            "message": f"Pipeline failed: {str(e)}",
            "error": str(e)
        })

        try:
            from backend.core.firebase_client import get_firestore_client
            db = get_firestore_client()
            asyncio.run(db.update_project(project_id, {
                "status": "error",
                "error_message": str(e),
                "updated_at": utc_now().isoformat()
            }))
        except Exception:
            pass


@router.post("/upload")
async def upload_documents(
    background_tasks: BackgroundTasks,
    files: List[UploadFile] = File(...),
    project_id: Optional[str] = Form(None),
    project_title: Optional[str] = Form(None)
):
    """
    Upload construction documents and trigger AI agent pipeline.

    Args:
        files: List of uploaded files (PDF, DOCX, JPG, PNG)
        project_id: Existing project ID (optional)
        project_title: New project title (required if project_id is None)

    Returns:
        {status, project_id, job_id, files}
    """
    from backend.core.firebase_client import get_firestore_client

    # Validate inputs
    if not project_id and not project_title:
        raise HTTPException(
            status_code=400,
            detail="Either project_id or project_title must be provided"
        )
    if project_id and not _SAFE_PROJECT_ID.match(project_id):
        raise HTTPException(status_code=400, detail="Invalid project_id")

    # Create new project if needed
    if not project_id:
        db = get_firestore_client()
        project_data = {
            "name": project_title,
            "description": "",
            "status": "processing",
            "created_at": utc_now().isoformat(),
            "updated_at": utc_now().isoformat()
        }
        project_id = await db.create_project(project_data)

    # Create project-specific upload directory
    upload_dir = os.path.join(os.getenv("BUILDORA_UPLOAD_DIR", "uploads"), project_id)
    os.makedirs(upload_dir, exist_ok=True)

    # Save uploaded files
    uploaded_files = []
    file_paths = []

    for file in files:
        # Sanitize filename
        safe_filename = Path(file.filename or "").name
        if not safe_filename:
            continue
        file_location = os.path.join(upload_dir, safe_filename)

        with open(file_location, "wb") as file_object:
            shutil.copyfileobj(file.file, file_object)

        uploaded_files.append({
            "filename": safe_filename,
            "path": file_location,
            "size": os.path.getsize(file_location)
        })
        file_paths.append(file_location)

    if not file_paths:
        raise HTTPException(status_code=400, detail="No valid files were uploaded")

    # Generate job ID for tracking
    job_id = str(uuid.uuid4())

    # Initialize job tracker
    job_tracker[job_id] = {
        "status": "queued",
        "progress": 0,
        "message": "Upload complete, queuing pipeline"
    }

    # Trigger orchestrator in background
    background_tasks.add_task(
        run_orchestrator_background,
        project_id,
        file_paths,
        job_id
    )

    return {
        "status": "success",
        "project_id": project_id,
        "job_id": job_id,
        "files": uploaded_files,
        "message": "Files uploaded successfully. Processing started."
    }

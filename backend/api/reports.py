from fastapi import APIRouter, HTTPException
from fastapi.responses import Response
from pydantic import BaseModel
from backend.core.firebase_client import get_firestore_client
import json
import os
import datetime
from fpdf import FPDF

router = APIRouter()

from typing import Optional, Dict, Any

class CibdReportRequest(BaseModel):
    doc_type: str
    project: Optional[Dict[str, Any]] = None

class ReportGenerateRequest(BaseModel):
    project: Optional[Dict[str, Any]] = None

# Generated files, kept in memory: {project_id: {"pdf": bytes, "xlsx": bytes, "cibd_*": bytes, "_meta": {...}}}
# (Agent E's pipeline run also uploads its copies to Firebase Storage.)
_GENERATED_REPORTS = {}


def _human_size(n: int) -> str:
    return f"{n / 1024:.0f} KB" if n < 1024 * 1024 else f"{n / (1024 * 1024):.1f} MB"


@router.get("/reports/{project_id}")
async def get_reports_status(project_id: str):
    """Status of the main reports (PDF, XLSX), with real size and generation time."""
    store = _GENERATED_REPORTS.get(project_id, {})
    meta = store.get("_meta", {})

    def status(fmt: str) -> dict:
        if fmt not in store:
            return {"status": "queued"}
        return {"status": "ready", "file_size": _human_size(len(store[fmt])), "generated_at": meta.get(fmt)}

    return {"pdf": status("pdf"), "xlsx": status("xlsx")}


@router.post("/reports/{project_id}/generate")
async def generate_report(project_id: str, req: ReportGenerateRequest = None):
    """Generate the PDF project report and XLSX cost tracker with Agent E's generators."""
    from backend.agents.agent_e.agent import AgentE
    from backend.core.clock import utc_now
    from backend.core.storage import get_storage_client

    db = get_firestore_client()
    if not await db.get_project(project_id):
        raise HTTPException(status_code=404, detail="Project not found")

    agent = AgentE(firestore_client=db, storage_client=get_storage_client())
    try:
        project_data = await agent._load_project_data(project_id)
        files = {
            "pdf": await agent._generate_pdf_report(project_id, project_data),
            "xlsx": await agent._generate_xlsx_report(project_id, project_data),
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Report generation failed: {e}")

    store = _GENERATED_REPORTS.setdefault(project_id, {})
    meta = store.setdefault("_meta", {})
    for fmt, path in files.items():
        with open(path, "rb") as f:
            store[fmt] = f.read()
        meta[fmt] = utc_now().isoformat() + "Z"

    return {"status": "success", "message": "Reports generated"}

@router.get("/reports/{project_id}/download/{format}")
async def download_report(project_id: str, format: str):
    """Download generated report"""
    if project_id not in _GENERATED_REPORTS or format not in _GENERATED_REPORTS[project_id]:
        raise HTTPException(status_code=404, detail="Report not generated yet")
    
    data = _GENERATED_REPORTS[project_id][format]
    
    if format == "pdf":
        return Response(content=data, media_type="application/pdf")
    elif format == "xlsx":
        return Response(content=data, media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
    else:
        raise HTTPException(status_code=400, detail="Invalid format")

@router.post("/reports/{project_id}/generate/cibd")
async def generate_cibd_report(project_id: str, req: CibdReportRequest):
    """Generate CIBD specific reports from knowledge base"""
    db = get_firestore_client()
    
    project = req.project if req and req.project else None
    if not project:
        project = await db.get_project(project_id)
    
    # Load knowledge base
    try:
        with open("knowledge_base.json", "r") as f:
            kb = json.load(f)
    except:
        kb = {}
        
    if project_id not in _GENERATED_REPORTS:
        _GENERATED_REPORTS[project_id] = {}
        
    doc_type = req.doc_type
    
    def clean_text(text):
        if not text: return "N/A"
        return str(text).encode('latin-1', 'replace').decode('latin-1')

    # Generate a simple PDF for the CIBD document
    pdf = FPDF()
    pdf.add_page()
    pdf.set_font("Arial", 'B', size=16)
    title = doc_type.replace('_', ' ').title()
    pdf.cell(200, 10, txt=f"CIDB Form: {clean_text(title)}", ln=1, align='C')
    
    pdf.set_font("Arial", size=12)
    pdf.ln(10)
    pdf.cell(200, 10, txt=f"Project: {clean_text(project.get('name', 'Unknown') if project else 'Unknown')}", ln=1)
    pdf.cell(200, 10, txt=f"Date Generated: {datetime.datetime.now().strftime('%Y-%m-%d')}", ln=1)
    
    pdf.ln(10)
    pdf.set_font("Arial", 'B', size=12)
    pdf.cell(200, 10, txt="Requirements from Knowledge Base:", ln=1)
    pdf.set_font("Arial", size=10)
    
    # Try to find requirements in KB
    doc_reqs = kb.get("requirements", {}).get("documents", {}).get(doc_type, {})
    if not doc_reqs:
        # Fallback to general documents list
        doc_reqs = kb.get("documents", {})
        
    for k, v in doc_reqs.items():
        if isinstance(v, dict):
            pdf.multi_cell(0, 10, txt=clean_text(f"- {k.replace('_', ' ').title()}: {v.get('description', 'Required')}"))
        else:
            pdf.cell(200, 10, txt=clean_text(f"- {k.replace('_', ' ').title()}"), ln=1)
            
    # Save to memory
    out = pdf.output(dest='S')
    _GENERATED_REPORTS[project_id][f"cibd_{doc_type}"] = bytes(out) if isinstance(out, (bytearray, bytes)) else out.encode('latin1')
    
    return {"status": "success", "message": f"{doc_type} generated"}

@router.get("/reports/{project_id}/download/cibd/{doc_type}")
async def download_cibd_report(project_id: str, doc_type: str):
    """Download CIBD report"""
    key = f"cibd_{doc_type}"
    if project_id not in _GENERATED_REPORTS or key not in _GENERATED_REPORTS[project_id]:
        raise HTTPException(status_code=404, detail="Report not generated yet")
        
    data = _GENERATED_REPORTS[project_id][key]
    return Response(content=data, media_type="application/pdf")

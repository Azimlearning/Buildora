from functools import lru_cache
import json

from fastapi import APIRouter, HTTPException
from openai import AsyncOpenAI
from pydantic import BaseModel

from backend.core.config import get_settings
from backend.core.firebase_client import get_firestore_client  # type: ignore

router = APIRouter()


@lru_cache(maxsize=1)
def _knowledge_base_text() -> str:
    """Load the CIDB knowledge base once instead of on every chat message."""
    try:
        with open("knowledge_base.json", "r", encoding="utf-8") as f:
            return json.dumps(json.load(f), indent=2)
    except (OSError, ValueError):
        return "CIBD knowledge base unavailable."


@lru_cache(maxsize=1)
def _openai_client(api_key: str) -> AsyncOpenAI:
    """Reuse one HTTP client across requests."""
    return AsyncOpenAI(api_key=api_key)

class ChatRequest(BaseModel):
    project_id: str
    message: str
    selected_sources: list[str] = []
    history: list[dict] = []

@router.post("/chat")
async def chat_endpoint(req: ChatRequest):
    db = get_firestore_client()
    project = await db.get_project(req.project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    kb_text = _knowledge_base_text()

    # API key comes from .env / environment via Settings (never hardcode secrets)
    settings = get_settings()
    if not settings.OPENAI_API_KEY:
        return {
            "reply": "The AI assistant isn't configured yet. Add OPENAI_API_KEY to your "
                     ".env file and restart the backend."
        }
    client = _openai_client(settings.OPENAI_API_KEY)

    system_prompt = f"""You are Buildora's AI assistant for construction project management.
You answer questions about the current project and CIDB compliance.

PROJECT DETAILS:
Name: {project.get('name', 'Unknown')}
Contractor: {project.get('contractor', 'Unknown')}
Status: {project.get('status', 'Unknown')}
Health Score: {project.get('health_score', 'N/A')}
CIDB Grade: {project.get('cidb_grade', 'N/A')}

SELECTED SOURCES TO REFERENCE:
{', '.join(req.selected_sources) if req.selected_sources else 'None selected'}

CIDB KNOWLEDGE BASE:
{kb_text[:2000]} # Truncated for context limits

Be concise, professional, and helpful. If asked about a source not selected, remind the user to select it.
"""

    messages = [{"role": "system", "content": system_prompt}]
    
    # Add history
    for msg in req.history[-5:]: # Keep last 5 messages for context
        if msg.get("role") in ["user", "assistant"]:
            messages.append({"role": msg["role"], "content": msg.get("content", "")})
            
    # Add current message
    messages.append({"role": "user", "content": req.message})

    try:
        response = await client.chat.completions.create(
            model=settings.OPENAI_CHAT_MODEL,
            messages=messages,
            max_tokens=500,
            temperature=0.7,
        )
        reply = response.choices[0].message.content
        return {"reply": reply}
    except Exception as e:
        print(f"OpenAI API Error: {e}")
        return {"reply": f"I encountered an error connecting to the AI service: {str(e)}"}

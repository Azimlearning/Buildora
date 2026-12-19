"""
Project chat assistant.

Providers (first one configured wins):
  - OpenRouter, free models only (OPENROUTER_API_KEY). Models are tried in groups of
    one primary + up to 3 fallbacks (OpenRouter's limit), group after group.
  - OpenAI (OPENAI_API_KEY, OPENAI_CHAT_MODEL).

The system prompt is built from the project's real data, and exposed at
GET /api/chat/context/{id} so the hosted demo can replay exactly the same context.
"""
from functools import lru_cache
import json
from typing import Any, Dict, List, Optional, Tuple

from fastapi import APIRouter, HTTPException
from openai import (AsyncOpenAI, APIConnectionError, APIStatusError, APITimeoutError,
                    AuthenticationError, RateLimitError)
from pydantic import BaseModel, Field

from backend.core.config import get_settings
from backend.core.firebase_client import get_firestore_client  # type: ignore

router = APIRouter()

OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1"
MAX_MESSAGE_CHARS = 1500


@lru_cache(maxsize=1)
def _knowledge_base_text() -> str:
    """Load the CIDB knowledge base once instead of on every chat message."""
    try:
        with open("knowledge_base.json", "r", encoding="utf-8") as f:
            return json.dumps(json.load(f), indent=2)
    except (OSError, ValueError):
        return "CIDB knowledge base unavailable."


@lru_cache(maxsize=4)
def _client(api_key: str, base_url: Optional[str]) -> AsyncOpenAI:
    """Reuse one HTTP client per provider."""
    return AsyncOpenAI(api_key=api_key, base_url=base_url) if base_url else AsyncOpenAI(api_key=api_key)


class ChatRequest(BaseModel):
    project_id: str
    message: str = Field(..., max_length=MAX_MESSAGE_CHARS)
    selected_sources: list[str] = []
    history: list[dict] = []


def build_system_prompt(project: Dict[str, Any], kb_text: str) -> str:
    """Everything the assistant should know about this project, from the agents' outputs."""
    def val(key: str, default: str = "Not found in documents") -> str:
        v = project.get(key)
        return str(v) if v not in (None, "", "Unknown Contractor") else default

    lines = [
        "You are Buildora's AI assistant for Malaysian construction project management.",
        "Answer questions about the current project and CIDB / DBKL compliance using ONLY the facts below",
        "and the knowledge base. If something is not in the facts, say you don't have that information.",
        "Be concise and practical. Use short bullet points for lists.",
        "Format: short sentences or '-' bullet points only. Never use tables, headings or code blocks (the chat window cannot render them).",
        "",
        "PROJECT",
        f"- Name: {val('name')}",
        f"- Contractor: {val('contractor')}",
        f"- Client: {val('client')}",
        f"- Location: {val('location')}",
        f"- Contract value (RM): {val('contract_value')}",
        f"- CIDB grade / registration: {val('cidb_grade')} / {val('cidb_registration')}",
        f"- Start / completion: {val('start_date')} / {val('end_date')}",
        f"- Scope: {val('scope')}",
        f"- Health score: {project.get('health_score', 'N/A')} / 100",
    ]

    compliance = project.get("compliance_score") or {}
    if isinstance(compliance, dict) and compliance:
        gaps = compliance.get("gaps") or []
        mandatory = [g.get("description_en", "") for g in gaps if g.get("mandatory")]
        optional = [g.get("description_en", "") for g in gaps if not g.get("mandatory")]
        lines += ["", "CIDB / DBKL COMPLIANCE (planning permission checklist)",
                  f"- Score: {round(compliance.get('score', 0))}% ({compliance.get('status', 'unknown')})",
                  f"- Missing mandatory documents ({len(mandatory)}): {', '.join(mandatory) or 'none'}",
                  f"- Missing if-applicable documents: {', '.join(optional) or 'none'}"]
        if compliance.get("contractor_issues"):
            lines.append(f"- Contractor licence issues: {'; '.join(compliance['contractor_issues'])}")

    milestones = project.get("milestones") or []
    if milestones:
        lines += ["", "SCHEDULE (milestones)"]
        for m in sorted(milestones, key=lambda m: str(m.get("planned_end_date") or "")):
            actual = m.get("actual_end_date") or "not finished"
            lines.append(f"- {m.get('name')}: planned {m.get('planned_end_date')}, actual {actual}, status {m.get('status')}")

    monitoring = project.get("monitoring_results") or {}
    alerts = (monitoring.get("delay_alerts") or []) + (monitoring.get("cost_variance_alerts") or [])
    if alerts:
        lines += ["", "ALERTS FROM MONITORING"]
        lines += [f"- {a.get('impact_description') or a.get('message') or a.get('title')}" for a in alerts[:8]]
    elif monitoring:
        lines += ["", "ALERTS FROM MONITORING", "- No schedule delays or cost overruns detected"]

    lines += ["", "CIDB KNOWLEDGE BASE (excerpt)", kb_text[:3000]]
    return "\n".join(lines)


def _provider(settings) -> Optional[Tuple[str, AsyncOpenAI, List[str]]]:
    if settings.OPENROUTER_API_KEY:
        models = [m.strip() for m in settings.OPENROUTER_MODELS.split(",") if m.strip()]
        # Only free models: a fallback to a paid model would be billed
        models = [m for m in models if m.endswith(":free") or m == "openrouter/free"] or ["openrouter/free"]
        return "openrouter", _client(settings.OPENROUTER_API_KEY, OPENROUTER_BASE_URL), models
    if settings.OPENAI_API_KEY:
        return "openai", _client(settings.OPENAI_API_KEY, None), [settings.OPENAI_CHAT_MODEL]
    return None


@router.get("/chat/context/{project_id}")
async def chat_context(project_id: str):
    """The system prompt the assistant uses for this project (also replayed by the hosted demo)."""
    from backend.api.projects import calculate_health_score

    project = await get_firestore_client().get_project(project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    project["health_score"] = calculate_health_score(project)["score"]
    return {"project_id": project_id, "system_prompt": build_system_prompt(project, _knowledge_base_text())}


@router.post("/chat")
async def chat_endpoint(req: ChatRequest):
    from backend.api.projects import calculate_health_score

    db = get_firestore_client()
    project = await db.get_project(req.project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    project["health_score"] = calculate_health_score(project)["score"]

    settings = get_settings()
    provider = _provider(settings)
    if provider is None:
        return {"reply": "The AI assistant isn't configured yet. Add OPENROUTER_API_KEY (free models) or "
                         "OPENAI_API_KEY to your .env file and restart the backend."}
    name, client, models = provider

    system_prompt = build_system_prompt(project, _knowledge_base_text())
    if req.selected_sources:
        system_prompt += "\n\nSELECTED SOURCE DOCUMENTS: " + ", ".join(req.selected_sources)

    messages = [{"role": "system", "content": system_prompt}]
    for msg in req.history[-6:]:  # recent turns only
        if msg.get("role") in ("user", "assistant"):
            messages.append({"role": msg["role"], "content": str(msg.get("content", ""))[:MAX_MESSAGE_CHARS]})
    messages.append({"role": "user", "content": req.message})

    # OpenRouter: one primary + at most 3 fallbacks per request, so walk the list in groups of 4
    groups = [models[i:i + 4] for i in range(0, len(models), 4)] if name == "openrouter" else [models]
    for group in groups:
        try:
            extra = {"models": group[1:]} if name == "openrouter" and len(group) > 1 else None
            response = await client.chat.completions.create(
                model=group[0], messages=messages, max_tokens=700, temperature=0.4, extra_body=extra,
            )
            reply = (response.choices[0].message.content or "").strip() if response.choices else ""
            if reply:
                return {"reply": reply, "model": getattr(response, "model", group[0])}
        except AuthenticationError:
            # Never echo the provider's message: it can contain part of the key
            print(f"[Chat] {name} rejected the API key (401)")
            key = "OPENROUTER_API_KEY" if name == "openrouter" else "OPENAI_API_KEY"
            return {"reply": f"The AI assistant can't connect: the {key} in .env was rejected "
                             "(invalid or revoked). Add a valid key and restart the backend."}
        except (RateLimitError, APIStatusError, APIConnectionError, APITimeoutError) as e:
            print(f"[Chat] {name} group {group[0]} unavailable: {type(e).__name__}")
            continue  # try the next group of models
        except Exception as e:
            print(f"[Chat] {name} error: {type(e).__name__}")
            continue

    return {"reply": "All the AI models are busy right now. Please try again in a minute."}

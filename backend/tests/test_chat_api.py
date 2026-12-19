"""Chat endpoint: clear messages, and the API key never leaks into replies."""
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock, patch

import httpx
import openai
from fastapi.testclient import TestClient

from backend.main import app


def _project(client):
    res = client.post("/api/upload", data={"project_title": "Chat Test"},
                      files={"files": ("a.txt", b"Contractor: ABC Sdn Bhd", "text/plain")})
    return res.json()["project_id"]


def test_chat_without_key_explains_setup():
    client = TestClient(app)
    reply = client.post("/api/chat", json={"project_id": _project(client), "message": "hi"}).json()["reply"]
    assert "OPENAI_API_KEY" in reply


def test_chat_rejected_key_does_not_leak_key():
    client = TestClient(app)
    pid = _project(client)
    err = openai.AuthenticationError(
        "Incorrect API key provided: sk-secret-1234",
        response=httpx.Response(401, request=httpx.Request("POST", "https://api.openai.com")),
        body=None,
    )
    fake = MagicMock()
    fake.chat.completions.create = AsyncMock(side_effect=err)
    settings = SimpleNamespace(OPENROUTER_API_KEY=None, OPENAI_API_KEY="sk-secret-1234", OPENAI_CHAT_MODEL="gpt-test")
    with patch("backend.api.chat.get_settings", return_value=settings), \
         patch("backend.api.chat._client", return_value=fake):
        reply = client.post("/api/chat", json={"project_id": pid, "message": "hi"}).json()["reply"]
    assert "rejected" in reply
    assert "sk-secret" not in reply


def test_chat_unknown_project_404():
    assert TestClient(app).post("/api/chat", json={"project_id": "nope", "message": "hi"}).status_code == 404


def test_openrouter_uses_free_models_in_groups_and_falls_through():
    client = TestClient(app)
    pid = _project(client)
    busy = openai.RateLimitError(
        "busy", response=httpx.Response(429, request=httpx.Request("POST", "https://openrouter.ai")), body=None)
    ok = SimpleNamespace(choices=[SimpleNamespace(message=SimpleNamespace(content="M-02 is 5 days late."))],
                         model="nvidia/nemotron-3.5-lightning:free")
    fake = MagicMock()
    fake.chat.completions.create = AsyncMock(side_effect=[busy, ok])
    settings = SimpleNamespace(
        OPENROUTER_API_KEY="or-test", OPENAI_API_KEY=None,
        OPENROUTER_MODELS="a:free,b:free,c:free,d:free,paid/model,e:free,openrouter/free",
    )
    with patch("backend.api.chat.get_settings", return_value=settings), \
         patch("backend.api.chat._client", return_value=fake):
        res = client.post("/api/chat", json={"project_id": pid, "message": "Which milestone is late?"}).json()
    assert res["reply"] == "M-02 is 5 days late."
    first, second = (c.kwargs for c in fake.chat.completions.create.call_args_list)
    assert first["model"] == "a:free" and first["extra_body"] == {"models": ["b:free", "c:free", "d:free"]}
    # the paid model was dropped; second group = e:free + openrouter/free
    assert second["model"] == "e:free" and second["extra_body"] == {"models": ["openrouter/free"]}


def test_chat_context_contains_project_facts():
    client = TestClient(app)
    pid = _project(client)
    prompt = client.get(f"/api/chat/context/{pid}").json()["system_prompt"]
    assert "ABC Sdn Bhd" in prompt and "COMPLIANCE" in prompt

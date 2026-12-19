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
    settings = SimpleNamespace(OPENAI_API_KEY="sk-secret-1234", OPENAI_CHAT_MODEL="gpt-test")
    with patch("backend.api.chat.get_settings", return_value=settings), \
         patch("backend.api.chat._openai_client", return_value=fake):
        reply = client.post("/api/chat", json={"project_id": pid, "message": "hi"}).json()["reply"]
    assert "rejected" in reply
    assert "sk-secret" not in reply


def test_chat_unknown_project_404():
    assert TestClient(app).post("/api/chat", json={"project_id": "nope", "message": "hi"}).status_code == 404

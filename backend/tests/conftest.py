"""
Keep the test suite offline.

Runs before any test module imports backend code, so Settings picks these up
(environment variables take priority over .env). Without this, tests that run
the real pipeline write to the live Firestore project and send Telegram alerts.
"""
import os
import tempfile

_TMP = tempfile.mkdtemp(prefix="buildora-tests-")

os.environ["FIREBASE_CREDENTIALS"] = os.path.join(_TMP, "no-credentials.json")  # missing → mock mode
os.environ["BUILDORA_MOCK_DB"] = os.path.join(_TMP, "mock_db.json")
os.environ["BUILDORA_UPLOAD_DIR"] = os.path.join(_TMP, "uploads")  # keep test files out of the repo
os.environ["DEBUG"] = "true"              # mock mode is only allowed in debug
os.environ["TELEGRAM_BOT_TOKEN"] = ""     # never message a real chat
os.environ["TELEGRAM_CHAT_ID"] = ""
os.environ["OPENAI_API_KEY"] = ""
os.environ["OPENROUTER_API_KEY"] = ""
os.environ["GLM_FALLBACK_MODE"] = "true"  # rule-based extraction, no network

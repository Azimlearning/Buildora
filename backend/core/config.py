"""
Configuration Management

Loads all environment variables and provides typed config access

Author: Chip/Azim
"""

from pydantic_settings import BaseSettings
from typing import Optional


class Settings(BaseSettings):
    """Application settings loaded from environment variables"""

    # AI / LLM Configuration (Z.AI)
    # 5 million credits available for competition
    GLM_API_KEY: str = "PLACEHOLDER_GLM_API_KEY_NOT_PROVIDED_YET"
    GLM_API_URL: str = "https://api.z.ai/api/paas/v4/chat/completions"
    GLM_MODEL: str = "glm-5"  # Strong performance for document processing
    GLM_FALLBACK_MODE: bool = False  # True = skip GLM calls and use rule-based extraction

    # Project chat assistant: OpenRouter free models (preferred) or OpenAI
    OPENROUTER_API_KEY: Optional[str] = None
    # Free models only, tried in this order (groups of 4: 1 primary + 3 fallbacks per request)
    OPENROUTER_MODELS: str = (
        "nvidia/nemotron-3-ultra-550b-a55b:free,z-ai/glm-5.3:free,google/gemma-4-31b-it:free,"
        "nvidia/nemotron-3.5-super-vl:free,nvidia/nemotron-3.5-lightning:free,"
        "google/gemma-4-26b-a4b-it:free,prime-intellect/intellect-4:free,openrouter/free"
    )
    OPENAI_API_KEY: Optional[str] = None
    OPENAI_CHAT_MODEL: str = "gpt-3.5-turbo"

    # Firebase Configuration
    FIREBASE_PROJECT_ID: str = "buildora-dev"
    FIREBASE_CREDENTIALS: str = "./firebase-credentials.json"
    FIREBASE_STORAGE_BUCKET: str = "buildora-dev.appspot.com"

    # Telegram Bot (Agent E - Alerts/Reminders)
    TELEGRAM_BOT_TOKEN: Optional[str] = None
    TELEGRAM_CHAT_ID: Optional[str] = None

    # FastAPI Configuration
    FASTAPI_HOST: str = "0.0.0.0"
    FASTAPI_PORT: int = 8000
    FASTAPI_RELOAD: bool = True
    CORS_ORIGINS: str = "http://localhost:5173,http://localhost:3000"

    # Application Settings
    DEBUG: bool = True
    LOG_LEVEL: str = "INFO"
    ENVIRONMENT: str = "development"

    # Agent Configuration
    DELAY_THRESHOLD_DAYS: int = 3
    COST_VARIANCE_THRESHOLD: float = 0.08
    CIDB_PASS_SCORE: int = 70
    # True = show sample alerts when a project has none (handy for staged demos only)
    USE_DEMO_ALERTS: bool = False

    class Config:
        env_file = ".env"
        case_sensitive = True
        extra = "ignore"

    @property
    def cors_origins_list(self) -> list[str]:
        """Parse CORS origins into list"""
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",")]


# Global settings instance
settings = Settings()


def get_settings() -> Settings:
    """Get application settings"""
    return settings

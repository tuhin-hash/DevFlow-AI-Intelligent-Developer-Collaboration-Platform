"""Application settings loaded from environment variables with safe defaults."""

from functools import lru_cache
from typing import List
from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


DEFAULT_DEV_SECRET = "devflow-ai-local-dev-secret-change-in-production"


class Settings(BaseSettings):
    """Central configuration for DevFlow AI backend."""

    APP_NAME: str = "DevFlow AI"
    APP_ENV: str = "development"
    DEBUG: bool = True
    API_V1_PREFIX: str = "/api/v1"

    # Database: PostgreSQL primary, SQLite development fallback
    DATABASE_URL: str = "sqlite:///./devflow_ai.db"

    # JWT Security
    JWT_SECRET_KEY: str = DEFAULT_DEV_SECRET
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60

    # CORS
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"

    # Ollama Local LLM
    OLLAMA_BASE_URL: str = "http://127.0.0.1:11434"
    OLLAMA_DEFAULT_MODEL: str = "llama3.2:3b"
    OLLAMA_TIMEOUT_SECONDS: int = 45

    model_config = SettingsConfigDict(
        env_file=(".env", "../.env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @model_validator(mode="after")
    def validate_production_security(self) -> "Settings":
        """Prevent running in production with unsafe default JWT secrets."""
        if self.APP_ENV.lower() == "production":
            if self.JWT_SECRET_KEY == DEFAULT_DEV_SECRET or len(self.JWT_SECRET_KEY) < 32:
                raise ValueError(
                    "JWT_SECRET_KEY must be set to a secure random string (>=32 chars) in production."
                )
        return self

    @property
    def cors_origins_list(self) -> List[str]:
        """Parse comma-separated CORS origins into a clean list."""
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    """Return cached application settings instance."""
    return Settings()

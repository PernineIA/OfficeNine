"""Application settings sourced from environment variables."""

from __future__ import annotations

from pathlib import Path

from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=[BACKEND_ROOT / ".env", ".env"],
        env_file_encoding="utf-8",
        extra="ignore",
    )

    environment: str = "dev"
    database_url: str = "postgresql+psycopg://postgres:postgres@localhost:5432/officenine"
    log_level: str = "INFO"

    # CORS
    cors_origins: str = "http://localhost:5173"

    # DB lifecycle
    db_auto_migrate: bool = False

    @model_validator(mode="after")
    def _defaults(self) -> "Settings":
        if self.environment == "dev" and "db_auto_migrate" not in self.model_fields_set:
            self.db_auto_migrate = True
        return self


settings = Settings()

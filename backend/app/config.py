"""Application settings, overridable via VECTORIZER_* environment variables."""

from __future__ import annotations

import os
from pathlib import Path

from pydantic import Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_prefix="VECTORIZER_",
        env_file=".env",
        extra="ignore",
    )

    # Database
    database_url: str

    # Authentication
    jwt_secret: SecretStr
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 30

    # Email verification
    verification_token_expire_minutes: int = 30
    frontend_url: str = "http://localhost:5173"

    # SMTP email configuration
    smtp_host: str | None = None
    smtp_port: int = 587
    smtp_username: str | None = None
    smtp_password: SecretStr | None = None
    smtp_from_email: str | None = None
    smtp_use_tls: bool = True

    # Storage
    data_dir: Path = Path("/data")
    job_ttl_minutes: int = 60
    cleanup_interval_seconds: int = 300

    # Upload limits
    max_upload_bytes: int = 20 * 1024 * 1024
    max_dimension: int = 8000
    max_pixels: int = 40_000_000

    # Tracing
    preview_max_edge: int = 512
    max_concurrent_traces: int = max(1, (os.cpu_count() or 2))
    trace_timeout_seconds: int = 120

    # Serving
    static_dir: Path | None = None
    cors_origins: list[str] = Field(default_factory=list)

    @property
    def jobs_dir(self) -> Path:
        return self.data_dir / "jobs"


settings = Settings()
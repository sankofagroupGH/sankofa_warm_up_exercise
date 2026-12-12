from functools import lru_cache
from typing import Literal

from pydantic import Field, SecretStr, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = "sqlite:///./daymark.db"
    secret_key: SecretStr = SecretStr("change-me")
    environment: str = "development"  # "production" turns on Secure cookies
    session_days: int = Field(default=7, gt=0, le=30)
    client_ip_source: Literal["socket", "render"] = "socket"
    login_rate_limit_window_seconds: int = Field(default=900, gt=0)
    login_rate_limit_pair_max_attempts: int = Field(default=5, gt=0)
    login_rate_limit_ip_max_attempts: int = Field(default=60, gt=0)
    registration_rate_limit_window_seconds: int = Field(default=3600, gt=0)
    registration_rate_limit_ip_max_attempts: int = Field(default=10, gt=0)
    registration_rate_limit_pair_max_attempts: int = Field(default=3, gt=0)
    # Comma-separated origins, only needed if the frontend runs on another origin in dev
    cors_origins: str = ""
    # Folder with the built React app (npm run build). Served at / if it exists.
    frontend_dist: str = "frontend_dist"

    @property
    def is_production(self) -> bool:
        return self.environment.strip().lower() == "production"

    @model_validator(mode="after")
    def validate_production_secret(self):
        secret = self.secret_key.get_secret_value()
        if self.is_production and (not secret.strip() or secret.strip() == "change-me"):
            raise ValueError("SECRET_KEY must be set to a non-default, non-empty value in production")
        return self

    @property
    def sqlalchemy_url(self) -> str:
        url = self.database_url
        # Neon / Render give postgres:// or postgresql:// — use the psycopg 3 driver
        if url.startswith("postgres://"):
            url = "postgresql://" + url[len("postgres://"):]
        if url.startswith("postgresql://"):
            url = "postgresql+psycopg://" + url[len("postgresql://"):]
        return url


@lru_cache
def get_settings() -> Settings:
    return Settings()

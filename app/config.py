from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = "sqlite:///./daymark.db"
    secret_key: str = "change-me"
    environment: str = "development"  # "production" turns on Secure cookies
    session_days: int = 7
    # Comma-separated origins, only needed if the frontend runs on another origin in dev
    cors_origins: str = ""
    # Folder with the built React app (npm run build). Served at / if it exists.
    frontend_dist: str = "frontend_dist"

    @property
    def is_production(self) -> bool:
        return self.environment.lower() == "production"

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

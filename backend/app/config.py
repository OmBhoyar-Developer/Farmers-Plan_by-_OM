from functools import lru_cache

from pydantic import Field, HttpUrl
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    firebase_database_url: HttpUrl = "https://farmer-assist-asymptote-default-rtdb.firebaseio.com"
    firebase_auth_token: str = ""
    database_path: str = "./data/agropulse.db"
    poll_interval_seconds: float = Field(default=2, gt=0)
    history_interval_seconds: float = Field(default=10, gt=0)
    node_stale_seconds: float = Field(default=20, gt=0)
    pump_flow_lpm: float = Field(default=25, ge=0)
    cors_origins: str = "http://localhost:5173"

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()

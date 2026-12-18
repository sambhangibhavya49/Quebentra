"""Application configuration loaded from environment variables."""

from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Runtime settings for Supabase, IPFS Kubo, and app behavior."""

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_name: str = "Smart Lending MVP API"
    supabase_url: str = "https://your-project.supabase.co"
    supabase_service_key: str = "your-service-role-key"
    ipfs_kubo_url: str = "http://127.0.0.1:5001"
    ipfs_mock_mode: bool = True
    evm_rpc_url: str = "http://127.0.0.1:8545"
    lending_contract_address: str = "0x0000000000000000000000000000000000000000"


@lru_cache
def get_settings() -> Settings:
    """Return cached application settings instance."""
    return Settings()

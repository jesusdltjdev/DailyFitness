from functools import lru_cache
from typing import Literal

from pydantic import SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(extra="ignore")

    app_env: Literal["local", "production"] = "production"
    cors_allowed_origins: str = ""
    # Runtime role only (dailyfitness_app): RLS is bypassed by the owner role.
    database_url: SecretStr = SecretStr("")
    # Takes precedence: on Neon, DATABASE_URL (written by `neon env pull`) is the owner login.
    app_database_url: SecretStr = SecretStr("")
    enable_personal_profile: bool = False
    # Live prescriptions. Unset means on only in local: the public demo takes no keys (RF-09).
    enable_live_coach: bool | None = None
    # Garmin Personal API, used only with the personal profile (RF-03).
    garmin_personal_api_token: SecretStr = SecretStr("")
    garmin_personal_api_base_url: str = ""
    # Pinned model ids per BYOK provider (RNF-07). The key always comes from the request.
    llm_gemini_model: str = "gemini-3.5-flash-lite"
    llm_openai_model: str = "gpt-6-luna"
    llm_local_base_url: str = ""
    llm_local_model: str = "local-model"
    # Server-side Mistral (EU) for live demo runs (ADR-003). Never BYOK: the key stays here.
    # ENABLE_MISTRAL_LIVE is the kill switch; without MISTRAL_API_KEY it is off as well.
    enable_mistral_live: bool = False
    mistral_api_key: SecretStr = SecretStr("")
    mistral_model: str = "mistral-small-latest"
    # Daily request budget (UTC day), per API instance: global and per client IP.
    mistral_daily_budget: int = 200
    mistral_daily_budget_per_ip: int = 5
    # Tracing is off unless both Langfuse keys are set (RF-12).
    langfuse_host: str = "https://cloud.langfuse.com"
    langfuse_public_key: str = ""
    langfuse_secret_key: SecretStr = SecretStr("")

    @property
    def runtime_database_url(self) -> str:
        return (self.app_database_url or self.database_url).get_secret_value()

    @property
    def cors_origins(self) -> list[str]:
        return [origin.strip() for origin in self.cors_allowed_origins.split(",") if origin.strip()]

    @property
    def live_coach_enabled(self) -> bool:
        if self.enable_live_coach is None:
            return self.app_env == "local"
        return self.enable_live_coach

    @property
    def mistral_live_enabled(self) -> bool:
        return self.enable_mistral_live and bool(self.mistral_api_key.get_secret_value())

    @property
    def personal_profile_enabled(self) -> bool:
        """The personal profile is never exposed outside a local environment (RF-03)."""
        return self.app_env == "local" and self.enable_personal_profile


@lru_cache
def get_settings() -> Settings:
    return Settings()

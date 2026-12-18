from functools import lru_cache
from typing import Literal, Self

from pydantic import AliasChoices, Field, SecretStr, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(extra="ignore", populate_by_name=True)

    app_env: Literal["local", "production"] = "production"
    # Set to "1" by Vercel itself on every deployment (system environment variable).
    vercel: str = ""
    # Trust x-real-ip / x-forwarded-for off Vercel too: only behind a proxy that rewrites them.
    trust_proxy_headers: bool = False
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
    # Server-side live provider for the public demo (ADR-003). Never BYOK: keys stay here.
    # LIVE_PROVIDER picks it: "mistral" (EU, default, official-release path) or "groq" (US,
    # demo only: it sees invented data and nothing else). ENABLE_LIVE_DEMO is the single kill
    # switch (old name ENABLE_MISTRAL_LIVE still works); without the provider key it is off.
    live_provider: Literal["groq", "mistral"] = "mistral"
    enable_live_demo: bool = Field(
        default=False, validation_alias=AliasChoices("ENABLE_LIVE_DEMO", "ENABLE_MISTRAL_LIVE")
    )
    mistral_api_key: SecretStr = SecretStr("")
    mistral_model: str = "mistral-small-latest"
    groq_api_key: SecretStr = SecretStr("")
    groq_model: str = "openai/gpt-oss-20b"
    # Daily budget in provider calls (UTC day), per API instance: global and per client IP.
    live_daily_budget: int = Field(
        default=200, validation_alias=AliasChoices("LIVE_DAILY_BUDGET", "MISTRAL_DAILY_BUDGET")
    )
    live_daily_budget_per_ip: int = Field(
        default=20,
        validation_alias=AliasChoices("LIVE_DAILY_BUDGET_PER_IP", "MISTRAL_DAILY_BUDGET_PER_IP"),
    )
    # Tokens-per-minute cap of the live provider (Groq free tier: 8000). 0 = off (paid plans).
    live_tpm_limit: int = 0
    # Tracing is off unless both Langfuse keys are set (RF-12).
    langfuse_host: str = "https://cloud.langfuse.com"
    langfuse_public_key: str = ""
    langfuse_secret_key: SecretStr = SecretStr("")

    @field_validator("*", mode="before")
    @classmethod
    def clean_pasted_value(cls, value: object) -> object:
        """A BOM, spaces or a newline pasted with a value must not break requests later."""
        if isinstance(value, str):
            return value.replace("\ufeff", "").strip()
        if isinstance(value, SecretStr):
            return SecretStr(value.get_secret_value().replace("\ufeff", "").strip())
        return value

    @model_validator(mode="after")
    def refuse_local_on_vercel(self) -> Self:
        """APP_ENV=local opens the docs, BYOK and the personal profile: never on a deployment."""
        if self.vercel and self.app_env == "local":
            raise ValueError("APP_ENV_LOCAL_ON_VERCEL")
        return self

    @property
    def proxy_headers_trusted(self) -> bool:
        """Client-IP headers count only where a proxy writes them (audit A-7)."""
        return bool(self.vercel) or self.trust_proxy_headers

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
    def live_demo_key(self) -> str:
        key = self.groq_api_key if self.live_provider == "groq" else self.mistral_api_key
        return key.get_secret_value()

    @property
    def live_demo_enabled(self) -> bool:
        return self.enable_live_demo and bool(self.live_demo_key)

    @property
    def personal_profile_enabled(self) -> bool:
        """The personal profile is never exposed outside a local environment (RF-03)."""
        return self.app_env == "local" and self.enable_personal_profile


@lru_cache
def get_settings() -> Settings:
    return Settings()

"""AETHRIX runtime configuration.

All configuration is environment driven so the same code runs in:
  * a fully offline / demonstration mode (no models configured), and
  * a production mode wired to hosted inference providers.

Nothing here is ever hard-coded with a secret.  If a provider key is missing the
corresponding provider simply reports itself as UNAVAILABLE through
``/api/v1/system/capabilities`` instead of silently pretending to work.
"""
from __future__ import annotations

from functools import lru_cache
from typing import Literal

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env", env_file_encoding="utf-8", extra="ignore", case_sensitive=False
    )

    # ------------------------------------------------------------------ app
    app_name: str = "AETHRIX"
    app_version: str = "1.0.0"
    environment: Literal["development", "staging", "production"] = "development"
    debug: bool = False
    log_level: str = "INFO"

    # Hosts allowed to call the API (comma separated).  "*" allows all, which is
    # the sane default for a public demonstration deployment behind a proxy.
    cors_origins: str = "*"
    api_prefix: str = "/api/v1"

    # ---------------------------------------------------------- data policy
    # Images are processed in-memory and never written to disk unless a
    # researcher explicitly enables dataset collection (opt-in, consent gated).
    retain_images: bool = False
    dataset_dir: str = "./var/datasets"
    session_ttl_minutes: int = 30
    max_upload_mb: int = 12

    # ---------------------------------------------------------- providers
    # Vision (object detection / segmentation / captioning)
    vision_provider: Literal["auto", "hosted", "local", "demo"] = "auto"
    hf_token: str | None = None
    vision_model: str = "facebook/detr-resnet-50"
    caption_model: str = "Salesforce/blip-image-captioning-base"

    # OCR
    ocr_provider: Literal["auto", "tesseract", "paddle", "demo"] = "auto"
    tesseract_langs: str = "eng"

    # Reasoning / LLM (OpenAI-compatible chat completions endpoint)
    llm_provider: Literal["auto", "openai", "groq", "ollama", "demo"] = "auto"
    llm_base_url: str = "https://api.openai.com/v1"
    llm_api_key: str | None = None
    llm_model: str = "gpt-4o-mini"
    llm_timeout_seconds: float = 20.0
    llm_max_tokens: int = 420

    # Speech
    stt_provider: Literal["auto", "browser", "whisper", "demo"] = "auto"
    stt_model: str = "openai/whisper-small"
    tts_provider: Literal["auto", "browser", "hosted"] = "auto"

    # ---------------------------------------------------------- safety
    # Hard ceiling on what the assistant may assert about road safety.
    safety_policy_version: str = "2026.1"
    enable_mobility_language_filter: bool = True

    @property
    def cors_origin_list(self) -> list[str]:
        raw = (self.cors_origins or "*").strip()
        if raw == "*":
            return ["*"]
        return [o.strip() for o in raw.split(",") if o.strip()]

    @property
    def upload_limit_bytes(self) -> int:
        return self.max_upload_mb * 1024 * 1024


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()

"""Replaceable capability providers.

The design rule for AETHRIX is *model replacement without application redesign*.
Every intelligence system talks to a small protocol; a concrete provider can be
a local PyTorch model, a hosted inference endpoint, or the deterministic
demonstration provider.  Swapping one out is a single environment variable.
"""
from __future__ import annotations

from dataclasses import dataclass
from typing import Protocol, runtime_checkable

from app.core.schemas import OcrResult, PerceptionResult, ProviderState


@dataclass(frozen=True)
class ProviderInfo:
    name: str
    kind: str            # vision | ocr | llm | stt | tts
    state: ProviderState
    detail: str
    model: str | None = None
    latency_hint_ms: int | None = None


@runtime_checkable
class VisionProvider(Protocol):
    info: ProviderInfo

    async def perceive(self, image: bytes, *, hint: str | None = None) -> PerceptionResult:
        ...


@runtime_checkable
class OcrProvider(Protocol):
    info: ProviderInfo

    async def read(self, image: bytes) -> OcrResult:
        ...


@runtime_checkable
class LanguageProvider(Protocol):
    info: ProviderInfo

    async def complete(self, *, system: str, user: str, max_tokens: int = 400) -> str:
        ...

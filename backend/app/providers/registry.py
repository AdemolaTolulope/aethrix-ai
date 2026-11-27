"""Provider registry — the single place where capability wiring is decided."""
from __future__ import annotations

from app.core.config import settings
from app.core.schemas import ProviderState
from app.providers import demo, live
from app.providers.base import ProviderInfo


class ProviderRegistry:
    def __init__(self) -> None:
        self._hf_vision = live.HuggingFaceVisionProvider()
        self._tesseract = live.TesseractOcrProvider()
        self._llm = live.OpenAICompatibleProvider()
        self._demo = demo.demo_providers()

    # ---------------------------------------------------------------- vision
    def vision(self):
        pref = settings.vision_provider
        if pref in {"auto", "hosted"} and self._hf_vision.info.state is ProviderState.READY:
            return self._hf_vision
        if pref == "local":
            from app.providers.local_vision import LocalUltralyticsProvider
            provider = LocalUltralyticsProvider()
            if provider.info.state is ProviderState.READY:
                return provider
        return self._demo[0]

    # ------------------------------------------------------------------- ocr
    def ocr(self):
        pref = settings.ocr_provider
        if pref in {"auto", "tesseract"} and self._tesseract.info.state is ProviderState.READY:
            return self._tesseract
        return self._demo[1]

    # ------------------------------------------------------------------- llm
    def language_model(self):
        pref = settings.llm_provider
        if pref != "demo" and self._llm.info.state is ProviderState.READY:
            return self._llm
        return self._demo[2]

    # ------------------------------------------------------------- inventory
    def inventory(self) -> dict[str, ProviderInfo]:
        return {
            "vision": self.vision().info,
            "ocr": self.ocr().info,
            "llm": self.language_model().info,
            "stt": ProviderInfo(
                name="browser-speech-recognition",
                kind="stt",
                state=ProviderState.READY,
                detail="On-device Web Speech API in Chromium/Android; audio never leaves the device when available.",
                model="webkitSpeechRecognition",
            ),
            "tts": ProviderInfo(
                name="browser-speech-synthesis",
                kind="tts",
                state=ProviderState.READY,
                detail="On-device SpeechSynthesis with Nigerian English voice selection when installed.",
                model="SpeechSynthesis",
            ),
            "depth": ProviderInfo(
                name="monocular-depth",
                kind="vision",
                state=(ProviderState.READY if settings.hf_token else ProviderState.DEMO),
                detail=("Depth-Anything style estimate available via HF" if settings.hf_token
                        else "Illustrative depth field only — no metric reconstruction claimed"),
                model="illustrative-depth-v1",
            ),
        }

    def summary(self) -> dict[str, str]:
        return {k: v.state.value for k, v in self.inventory().items()}


registry = ProviderRegistry()

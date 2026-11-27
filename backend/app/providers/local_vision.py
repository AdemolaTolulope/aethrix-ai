"""Optional local Ultralytics YOLO provider (offline / low-bandwidth deployment).

Enabled with VISION_PROVIDER=local.  Imported lazily so the base install stays
small enough for a classroom laptop or a Raspberry-Pi class edge deployment.
"""
from __future__ import annotations

import io
import time

from app.core.schemas import (
    BBox,
    Detection,
    Evidence,
    PerceptionResult,
    ProviderState,
)
from app.providers.base import ProviderInfo


class LocalUltralyticsProvider:
    def __init__(self) -> None:
        try:
            from ultralytics import YOLO  # type: ignore  # noqa: F401
            self._ready = True
            self._detail = "ultralytics installed — weights load on first inference"
        except Exception as exc:  # pragma: no cover - environment dependent
            self._ready = False
            self._detail = f"ultralytics not installed ({exc.__class__.__name__})"
        self._model = None
        self.info = ProviderInfo(
            name="ultralytics-yolo",
            kind="vision",
            state=ProviderState.READY if self._ready else ProviderState.UNAVAILABLE,
            detail=self._detail,
            model="yolov8n.pt",
            latency_hint_ms=220,
        )

    def _load(self):
        if self._model is None:
            from ultralytics import YOLO  # type: ignore

            self._model = YOLO("yolov8n.pt")
        return self._model

    async def perceive(self, image: bytes, *, hint: str | None = None) -> PerceptionResult:
        import asyncio

        return await asyncio.to_thread(self._perceive_sync, image)

    def _perceive_sync(self, image: bytes) -> PerceptionResult:
        from PIL import Image

        started = time.perf_counter()
        model = self._load()
        img = Image.open(io.BytesIO(image)).convert("RGB")
        width, height = img.size
        results = model.predict(img, verbose=False)
        detections: list[Detection] = []
        for result in results:
            names = result.names
            for box in result.boxes:
                xyxy = box.xyxy[0].tolist()
                detections.append(
                    Detection(
                        label=str(names[int(box.cls[0])]),
                        confidence=float(box.conf[0]),
                        bbox=BBox(
                            x=xyxy[0] / width, y=xyxy[1] / height,
                            w=(xyxy[2] - xyxy[0]) / width, h=(xyxy[3] - xyxy[1]) / height,
                        ),
                        class_id=int(box.cls[0]),
                        provider=self.info.name,
                    )
                )
        return PerceptionResult(
            detections=detections,
            inference_ms=round((time.perf_counter() - started) * 1000, 1),
            provider=self.info.name,
            evidence=Evidence.MEASURED,
            environment="unknown",
            uncertainty_notes=["YOLO detection is single-frame and does not measure distance or speed."],
        )

"""SYSTEM 06 — AURACOG: multimodal reasoning and task routing.

AURACOG decides *which* intelligence pipeline answers a request, runs it, and
passes the result through the safety gate.  The router is deliberately
interpretable: every decision carries the pipeline it selected and a rationale,
so judges, researchers and auditors can see exactly why a modality was used.
"""
from __future__ import annotations

import re
import time

from app.core import safety
from app.core.text import spoken as to_spoken
from app.core.config import settings
from app.core.schemas import (
    AssistantTurn,
    Evidence,
    Intent,
    PerceptionResult,
    RoutingDecision,
)
from app.providers.registry import registry
from app.services import street as street_service

SYSTEM_PROMPT = """You are AETHRIX, an accessibility assistant for blind and low-vision users in Nigeria.
Rules you must never break:
- Describe only what the supplied perception data supports. Say when something is uncertain.
- Never claim a crossing is safe. Never invent distance, speed or vehicle direction.
- Never claim you detect every hazard.
- Use short, calm, plain sentences. No markdown, no bullet characters, no emoji.
- Always remind the user of the limits of camera-based awareness when describing streets.
"""

# Ordered by specificity. Each entry:
#   (intent, keywords, pipeline, needs_camera, keyword_weight)
# The weight resolves verb/noun collisions: asking to *explain a document* is a
# learning task even though the noun "document" would otherwise match READX.
ROUTES: list[tuple[Intent, tuple[str, ...], list[str], bool, float]] = [
    (Intent.STOP, ("stop", "quiet", "silence", "be quiet", "cancel"), ["audio.halt"], False, 1.6),
    (Intent.REPEAT, ("repeat", "say that again", "again please", "what did you say"), ["session.replay"], False, 1.6),
    (Intent.HELP, ("help", "what can you do", "commands", "how do i use"), ["reasoning.help"], False, 1.5),
    (Intent.STREET, ("cross the road", "road ahead", "street", "traffic", "pavement", "kerb",
                     "my surroundings", "surroundings", "what is in front", "describe the road",
                     "safe to cross", "junction", "bus stop"),
     ["capture", "preprocess", "vision.detect", "vision.segment", "scene.graph",
      "safety.audit", "speech.synthesise"], True, 1.0),
    (Intent.READ, ("read", "notice", "letter", "document", "paper", "book", "sign", "label",
                   "receipt", "menu", "exam", "poster", "what does this say", "text"),
     ["capture", "preprocess", "ocr.extract", "layout.order", "nlp.summarise",
      "safety.audit", "speech.synthesise"], True, 1.0),
    (Intent.OBJECT, ("what am i holding", "what is this", "this object", "identify",
                     "what is it used for", "describe this item"),
     ["capture", "preprocess", "vision.classify", "ocr.extract", "reasoning.describe",
      "safety.audit", "speech.synthesise"], True, 1.2),
    (Intent.SPATIAL, ("3d", "spatial", "map", "layout of the room", "where is the door",
                      "scene graph", "reconstruct", "depth"),
     ["capture", "vision.detect", "depth.estimate", "spatial.reconstruct",
      "scene.graph", "speech.synthesise"], True, 1.1),
    (Intent.LEARN, ("explain", "summarise", "summarize", "teach me", "study", "learn",
                    "what does it mean", "quiz me", "understand this"),
     ["capture?", "ocr.extract", "nlp.summarise", "reasoning.explain",
      "speech.synthesise"], False, 1.45),
    (Intent.SETTINGS, ("slower", "faster", "speech rate", "louder", "contrast", "font size",
                       "settings", "haptic", "high contrast"),
     ["settings.update", "speech.confirm"], False, 1.4),
]


def classify(transcript: str) -> RoutingDecision:
    text = (transcript or "").lower().strip()
    best: tuple[int, Intent, list[str], bool, str] | None = None
    for intent, keywords, pipeline, needs_cam, weight in ROUTES:
        for kw in keywords:
            if kw in text:
                # Score = keyword length (specificity) × intent weight.
                score = len(kw) * weight
                if best is None or score > best[0]:
                    best = (score, intent, pipeline, needs_cam, kw)
    if best is None:
        return RoutingDecision(
            intent=Intent.UNKNOWN,
            confidence=0.2,
            pipeline=["reasoning.clarify", "speech.synthesise"],
            provider=registry.language_model().info.name,
            rationale="No command keyword matched; asking a clarifying question instead of guessing.",
        )
    score, intent, pipeline, needs_cam, kw = best
    confidence = min(0.97, 0.55 + 0.05 * len(kw.split()))
    return RoutingDecision(
        intent=intent,
        confidence=round(confidence, 2),
        pipeline=pipeline,
        provider=registry.language_model().info.name,
        rationale=f"Matched phrase '{kw}' → {intent.value}",
        requires_camera=needs_cam,
    )


def _detection_sentence(perception: PerceptionResult) -> str:
    if not perception.detections:
        return "I did not detect any objects I can name with confidence."
    by_label: dict[str, list[float]] = {}
    for d in perception.detections:
        by_label.setdefault(d.label, []).append(d.confidence)
    parts: list[str] = []
    for label, confs in sorted(by_label.items(), key=lambda kv: -max(kv[1])):
        count = len(confs)
        conf = max(confs)
        qualifier = "with high confidence" if conf >= 0.85 else (
            "with moderate confidence" if conf >= 0.7 else "with low confidence")
        if count > 1:
            parts.append(f"{count} possible {label}s {qualifier}")
        else:
            parts.append(f"a {label} {qualifier}")
    return to_spoken("I can see " + ", ".join(parts) + ".")


def _relation_sentence(perception: PerceptionResult) -> str:
    if not perception.relations:
        return ""
    rel = perception.relations[:2]
    phrases = [f"the {r.subject} appears {r.predicate} the {r.object}" for r in rel]
    return "Spatially, " + ", and ".join(phrases) + "."


def compose_reply(transcript: str, decision: RoutingDecision,
                  perception: PerceptionResult | None = None) -> str:
    """Deterministic response composer (used for demo/low-connectivity mode)."""
    intent = decision.intent
    if intent is Intent.HELP:
        return ("I can do four things. One, describe your surroundings or a street ahead. "
                "Two, read a document, notice or label aloud. Three, identify an object and "
                "explain what it is used for. Four, explain or summarise study material. "
                "Press the large Describe button, or just speak after the tone.")
    if intent is Intent.REPEAT:
        return "I will repeat my previous answer when you ask, or press the Repeat button."
    if intent is Intent.STOP:
        return "Stopped. I am no longer speaking or watching."
    if intent is Intent.SETTINGS:
        return ("You can make my speech faster or slower, raise the contrast, enlarge text, "
                "and turn on vibration feedback. Say slower, faster, or open settings.")
    if intent is Intent.UNKNOWN:
        return ("I did not catch a command. You can say: describe my surroundings, "
                "read this notice, what am I holding, or help.")
    if perception is None:
        return ("I need a camera picture for that. Point your phone forward and tap the "
                "large Capture button, or say capture.")
    if intent is Intent.STREET:
        assessment = street_service.assess(perception)
        return assessment.spoken
    if intent is Intent.READ:
        return ("I have the document image. Tap read aloud, and I will speak the text "
                "in reading order with page confidence.")
    if intent is Intent.OBJECT:
        return (_detection_sentence(perception) + " " + _relation_sentence(perception)).strip()
    if intent is Intent.SPATIAL:
        return ("I have built a spatial sketch of this view. Open SPATIA to explore it in "
                "three dimensions, or I can describe the arrangement aloud.")
    return "I am ready. Tell me what you need."


async def handle_turn(transcript: str, perception: PerceptionResult | None,
                      session_id: str | None = None) -> AssistantTurn:
    started = time.perf_counter()
    decision = classify(transcript)
    reply = compose_reply(transcript, decision, perception)

    # Optional LLM refinement — only when a provider is genuinely configured.
    lm = registry.language_model()
    if lm.info.state.value == "ready" and decision.intent not in {Intent.STOP, Intent.SETTINGS}:
        context = ""
        if perception:
            labels = ", ".join(f"{d.label} ({d.confidence:.2f})" for d in perception.detections[:12])
            context = (f"Perception provider={perception.provider} "
                       f"evidence={perception.evidence.value}. Detections: {labels}. "
                       f"Caption: {perception.caption or 'none'}. "
                       f"Uncertainty: {'; '.join(perception.uncertainty_notes) or 'none'}.")
        try:
            refined = await lm.complete(
                system=SYSTEM_PROMPT,
                user=f"User said: {transcript}\nPerception data: {context}\n"
                     f"Answer in at most four short sentences.",
                max_tokens=settings.llm_max_tokens,
            )
            if refined:
                reply = refined
        except Exception:  # noqa: BLE001 - never fail a turn because of an LLM
            pass

    context = "street" if decision.intent in {Intent.STREET, Intent.SPATIAL} else "general"
    safe_reply, audit = safety.enforce(to_spoken(reply), context=context)
    if decision.intent is Intent.STREET:
        safe_reply = safety.with_limits(safe_reply, context="street")

    return AssistantTurn(
        transcript=transcript,
        reply=safe_reply,
        intent=decision.intent,
        routing=decision,
        perception=perception,
        latency_ms=round((time.perf_counter() - started) * 1000 + (perception.inference_ms if perception else 0), 1),
        safety_audit=audit,
    )


def normalise_ocr_request(transcript: str) -> str | None:
    """Extract a document question, if the user asked one ('what is the deadline?')."""
    match = re.search(r"(?:what|when|where|who|how)[^.?!]*\?", transcript, re.IGNORECASE)
    return match.group(0) if match else None


def evidence_label(perception: PerceptionResult | None) -> str:
    if perception is None:
        return Evidence.UNAVAILABLE.value
    return perception.evidence.value

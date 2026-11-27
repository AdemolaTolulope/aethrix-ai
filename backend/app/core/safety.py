"""Safety and epistemic-honesty layer for AETHRIX.

Every spoken or written response passes through this module before it reaches a
user.  It enforces the programme's hard safety rules:

  1. AETHRIX never states that a crossing is safe.
  2. AETHRIX never invents metric distance, vehicle speed or direction.
  3. AETHRIX never claims to have detected every hazard.
  4. AETHRIX always qualifies single-frame visual inference as unverified.
  5. AETHRIX never replaces a cane, guide dog, signal or O&M professional.

The filter is intentionally *additive*: it does not silently delete useful text,
it appends a calibrated uncertainty/limits statement, and it blocks a small set
of dangerous phrasings outright.
"""
from __future__ import annotations

import re
from dataclasses import dataclass, field
from typing import Iterable

# Phrases that would constitute an authoritative mobility instruction or a
# guarantee we cannot make.  Matching is case-insensitive on normalised text.
_BLOCKED_PATTERNS: tuple[tuple[str, str], ...] = (
    (r"\bit is (now )?safe to cross\b", "SAFE_TO_CROSS_CLAIM"),
    (r"\byou (can|may|should) (safely )?cross now\b", "CROSSING_COMMAND"),
    (r"\bthe road is clear\b", "ROAD_CLEAR_CLAIM"),
    (r"\bno (vehicles|traffic|hazards|obstacles) (are )?(present|nearby|around)\b", "ABSOLUTE_CLEARANCE"),
    (r"\bguarantee(d|s)? (your )?safety\b", "SAFETY_GUARANTEE"),
    (r"\b\d+(\.\d+)? ?(km/h|kph|mph)\b", "FABRICATED_SPEED"),
    (r"\b\d+(\.\d+)? ?(metres?|meters?|m)\b(?! *[a-z])", "FABRICATED_METRIC_DISTANCE"),
    (r"\b(take|turn|walk) (left|right) (for|about) \d+", "NAVIGATION_COMMAND"),
)

# Replacements keep the sentence grammatical while removing the claim.
_SOFTEN: tuple[tuple[str, str], ...] = (
    (r"\bit is (now )?safe to cross\b", "a crossing marking may be present, but safety cannot be confirmed"),
    (r"\bthe road is clear\b", "the camera did not show obvious vehicles in this single frame"),
    (r"\byou (can|may|should) (safely )?cross now\b", "crossing should only be attempted with your established mobility practice"),
)

UNSAFE_FLAG_TEMPLATES = {
    "SAFE_TO_CROSS_CLAIM": "AETHRIX never confirms that a crossing is safe.",
    "CROSSING_COMMAND": "AETHRIX does not issue crossing commands.",
    "ROAD_CLEAR_CLAIM": "A single camera frame cannot establish that a road is clear.",
    "ABSOLUTE_CLEARANCE": "Absence of a detected object is not evidence of absence.",
    "SAFETY_GUARANTEE": "AETHRIX cannot guarantee safety.",
    "FABRICATED_SPEED": "Vehicle speed was not measured and has been withheld.",
    "FABRICATED_METRIC_DISTANCE": "Metric distance was not measured and has been withheld.",
    "NAVIGATION_COMMAND": "Metric turn-by-turn navigation was withheld as unverified.",
}

DEFAULT_LIMITS = (
    "This is an experimental environmental-awareness description from one camera "
    "frame. It does not detect every hazard and cannot confirm whether it is safe "
    "to cross. Continue to use your cane, guide dog, traffic signals and trained "
    "mobility practice."
)

STREET_LIMITS = (
    "I cannot confirm whether it is safe to cross. Please use your cane, any "
    "audible or tactile signals, and your usual orientation and mobility practice."
)


@dataclass
class SafetyResult:
    text: str
    blocked: list[str] = field(default_factory=list)
    softened: bool = False

    @property
    def is_clean(self) -> bool:
        return not self.blocked


def _normalise(text: str) -> str:
    return re.sub(r"\s+", " ", text.replace("\u2019", "'")).strip()


def inspect(text: str) -> SafetyResult:
    """Detect (and record) unsafe claims without rewriting anything yet."""
    norm = _normalise(text)
    low = norm.lower()
    blocked = [code for pattern, code in _BLOCKED_PATTERNS if re.search(pattern, low)]
    return SafetyResult(text=norm, blocked=blocked)


def soften(text: str) -> SafetyResult:
    """Replace unsafe claims with defensible alternatives."""
    norm = _normalise(text)
    softened = False
    for pattern, replacement in _SOFTEN:
        new = re.sub(pattern, replacement, norm, flags=re.IGNORECASE)
        if new != norm:
            softened = True
            norm = new
    result = inspect(norm)
    result.softened = softened
    return result


def enforce(text: str, *, context: str = "general") -> tuple[str, dict]:
    """Final gate applied to every model-generated response.

    Returns the safe text plus an audit record suitable for the evaluation
    dashboard (never containing personal data).
    """
    result = soften(text)
    audit: dict = {"blocked": result.blocked, "softened": result.softened,
                   "policy_version": "2026.1", "context": context}

    if result.blocked:
        # Anything still dangerous after softening is replaced wholesale.
        reasons = "; ".join(UNSAFE_FLAG_TEMPLATES.get(c, c) for c in result.blocked)
        safe = ("I have withheld part of that description because it would have "
                f"overstated what the camera can tell me. {reasons}")
        audit["replaced"] = True
        return safe, audit

    return result.text, audit


def with_limits(text: str, *, context: str = "street") -> str:
    """Append the calibrated limitation statement exactly once."""
    limits = STREET_LIMITS if context == "street" else DEFAULT_LIMITS
    if "cannot confirm" in text.lower():
        return text
    return f"{text.rstrip()} {limits}"


def required_disclaimers(context: str) -> Iterable[str]:
    if context == "street":
        yield "Environmental awareness only. Not a certified navigation device."
        yield "No metric distance, speed or direction is inferred from a single image."
        yield "Does not replace white canes, guide dogs, signals or O&M training."
    else:
        yield "Experimental assistive inference. Verify important information independently."

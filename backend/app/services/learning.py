"""SYSTEM 07 — LUMEN: personal accessibility and learning.

Spoken study material, structured explanations, comprehension checks and
per-user accessibility profiles.  Everything is generated from text the user
actually supplied — LUMEN does not invent curricula or fabricate facts.
"""
from __future__ import annotations

import re

from app.core.schemas import DocumentUnderstanding, Evidence
from app.services import documents

LEVELS = ("primary", "secondary", "tertiary", "professional")


def explain(document: DocumentUnderstanding, *, level: str = "secondary") -> dict:
    """Three-layer explanation: plain summary, key points, comprehension check."""
    text = document.ocr.text
    keywords = documents._keywords(text, 10)

    if level == "primary":
        opening = "This paper is telling people some important rules. Here is the simple version."
        sentence_cap = 9
    elif level == "professional":
        opening = "Here is a structured brief of the document."
        sentence_cap = 22
    else:
        opening = "Here is what this document is saying, in order."
        sentence_cap = 14

    points = documents._sentences(document.summary)[:4]
    spoken = opening + " " + " ".join(points)
    spoken = " ".join(spoken.split(" ")[: max(30, sentence_cap * 14)])

    quiz = [
        {
            "question": f"What does the document say about {keywords[0]}?" if keywords else
                        "What is the main instruction in the document?",
            "answer_hint": points[0] if points else "Re-read the first paragraph.",
        },
        {
            "question": "Which date or deadline appears in the document?"
                        if re.search(r"\b(20\d\d|january|february|march|april|may|june|july|august|september|october|november|december)\b", text, re.I)
                        else "Who is the document addressed to?",
            "answer_hint": next((s for s in documents._sentences(text)
                                 if re.search(r"\b(20\d\d|monday|tuesday|wednesday|thursday|friday)\b", s, re.I)),
                                "No explicit date was recognised."),
        },
    ]

    return {
        "level": level,
        "spoken": spoken,
        "key_terms": keywords,
        "comprehension_check": quiz,
        "evidence": document.ocr.evidence.value,
        "word_count": len(text.split()),
        "estimated_study_minutes": max(1, round(len(text.split()) / 140)),
    }


def simplify(text: str) -> str:
    replacements = {
        r"\bcandidates\b": "students", r"\bexamination\b": "exam",
        r"\bunauthorised\b": "not allowed", r"\bdisqualified\b": "stopped from taking the exam",
        r"\brequirement\b": "thing you must do", r"\bpermitted\b": "allowed",
        r"\bscheduled\b": "planned", r"\bidentification\b": "ID",
    }
    out = text
    for pattern, plain in replacements.items():
        out = re.sub(pattern, plain, out, flags=re.IGNORECASE)
    return out


ACCESSIBILITY_PROFILES = {
    "default": {"speech_rate": 1.0, "verbosity": "balanced", "contrast": "standard",
                "haptics": True, "auto_speak": True, "font_scale": 1.0, "reduce_motion": False},
    "low_vision": {"speech_rate": 0.95, "verbosity": "concise", "contrast": "high",
                   "haptics": True, "auto_speak": True, "font_scale": 1.35, "reduce_motion": False},
    "blind_power_user": {"speech_rate": 1.35, "verbosity": "concise", "contrast": "high",
                         "haptics": True, "auto_speak": True, "font_scale": 1.0, "reduce_motion": True},
    "first_time_learner": {"speech_rate": 0.85, "verbosity": "detailed", "contrast": "high",
                           "haptics": True, "auto_speak": True, "font_scale": 1.25, "reduce_motion": True},
    "low_bandwidth": {"speech_rate": 1.0, "verbosity": "concise", "contrast": "standard",
                      "haptics": False, "auto_speak": True, "font_scale": 1.0, "reduce_motion": True},
}


def profile(name: str) -> dict:
    data = dict(ACCESSIBILITY_PROFILES.get(name, ACCESSIBILITY_PROFILES["default"]))
    data["name"] = name if name in ACCESSIBILITY_PROFILES else "default"
    data["evidence"] = Evidence.MEASURED.value
    return data


def lesson_outline(title: str, source_text: str) -> dict:
    points = documents._sentences(source_text)[:6]
    return {
        "title": title,
        "segments": [
            {"index": i + 1, "heading": f"Part {i + 1}", "spoken": p,
             "pause_seconds": 2, "check_question": f"Can you restate part {i + 1} in your own words?"}
            for i, p in enumerate(points)
        ],
        "note": "Generated directly from the supplied text; no external facts were added.",
    }

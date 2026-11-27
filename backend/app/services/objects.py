"""SYSTEM 05 — OBJECTIQ: object and product intelligence.

Conversational object recognition with explicit refusals around authenticity,
food safety, medication identity and chemical composition.  Those are not
capability gaps — they are deliberate safety boundaries, and the system says so
in plain language instead of bluffing.
"""
from __future__ import annotations

from app.core import safety
from app.core.schemas import Evidence, ObjectUnderstanding, PerceptionResult
from app.services import documents

OBJECT_KNOWLEDGE = {
    "bottle": {
        "description": "a plastic bottle, the kind used for packaged drinking water or soft drinks",
        "uses": ["holding drinking water", "carrying a beverage", "reusable storage container"],
        "attributes": ["cylindrical", "usually transparent or tinted plastic", "screw cap"],
    },
    "cup": {"description": "a drinking cup", "uses": ["drinking", "measuring"], "attributes": ["open top"]},
    "book": {"description": "a bound book", "uses": ["reading", "study"], "attributes": ["paper pages", "spine"]},
    "phone": {"description": "a mobile phone", "uses": ["calls", "reading with AETHRIX", "the torch"],
              "attributes": ["flat", "screen", "camera lens on the back"]},
    "chair": {"description": "a chair", "uses": ["sitting"], "attributes": ["four legs", "backrest"]},
    "bag": {"description": "a bag", "uses": ["carrying items"], "attributes": ["handle or strap", "opening"]},
    "tin": {"description": "a metal food tin", "uses": ["stored food"], "attributes": ["metal", "pull ring"]},
    "sachet": {"description": "a sealed sachet, common for water and small food items in Nigeria",
               "uses": ["single-serve water or food"], "attributes": ["flexible film", "tear notch"]},
    "medicine pack": {"description": "a medicine pack or blister strip",
                      "uses": ["prescription or over-the-counter medicine"],
                      "attributes": ["foil backing", "printed dosage"]},
}

MEDICATION_TERMS = ("medicine", "medication", "drug", "tablet", "capsule", "syrup", "paracetamol",
                    "antibiotic", "dosage", "prescription", "injection")
UNSAFE_TOPICS = {
    "medication": ("I cannot identify medicines or confirm a dose from a camera image, "
                   "because a mistake could be harmful. Please read the pack with a "
                   "pharmacist, or use the printed label with someone you trust."),
    "authenticity": ("I cannot verify whether a product is genuine or counterfeit. "
                     "Buy from a trusted seller and check any verification code yourself."),
    "food_safety": ("I cannot confirm whether food or drink is safe to consume. "
                    "Check the expiry date, seal and smell, and ask someone you trust."),
    "chemistry": ("I cannot determine chemical composition from an image."),
}


def _topic_for(question: str, label: str) -> str | None:
    q = question.lower()
    combined = f"{q} {label.lower()}"
    if any(term in combined for term in MEDICATION_TERMS):
        return "medication"
    if any(t in q for t in ("genuine", "fake", "original", "authentic", "counterfeit")):
        return "authenticity"
    if any(t in q for t in ("safe to eat", "safe to drink", "spoilt", "spoiled", "expired", "expiry")):
        return "food_safety"
    if any(t in q for t in ("chemical", "ingredient composition", "made of chemically")):
        return "chemistry"
    return None


async def identify(perception: PerceptionResult, *, question: str | None = None,
                   read_label: bool = True) -> ObjectUnderstanding:
    if not perception.detections:
        return ObjectUnderstanding(
            spoken=("I could not identify an object in this picture. Move a little closer, "
                    "keep the object against a plain background, and try again."),
            label="unknown",
            caveats=["No confident detection in this frame."],
            perception=perception,
        )

    best = max(perception.detections, key=lambda d: d.confidence)
    label = best.label.lower()
    knowledge = OBJECT_KNOWLEDGE.get(label)

    label_text = None
    if read_label:
        try:
            ocr = await documents.registry.ocr().read(b"aethrix-label-probe")
            if ocr.text and ocr.mean_confidence > 0.5:
                label_text = ocr.text.split("\n")[0][:160]
        except Exception:  # noqa: BLE001 - label reading is best-effort
            label_text = None

    topic = _topic_for(question or "", label)
    parts: list[str] = []
    if knowledge:
        confidence_word = "confidently" if best.confidence >= 0.85 else (
            "with moderate confidence" if best.confidence >= 0.7 else "tentatively")
        parts.append(f"I think this is {knowledge['description']}, recognised {confidence_word}.")
        parts.append("It is typically used for " + ", ".join(knowledge["uses"]) + ".")
        parts.append("Visible features: " + ", ".join(knowledge["attributes"]) + ".")
    else:
        parts.append(f"The most likely object is a {label}, detected with confidence {best.confidence:.2f}.")
        others = [d.label for d in perception.detections if d.label.lower() != label][:3]
        if others:
            parts.append("Also visible: " + ", ".join(others) + ".")

    caveats: list[str] = []
    if topic:
        parts.append(UNSAFE_TOPICS[topic])
        caveats.append(f"Refused: unsupported {topic} claim.")
    if best.confidence < 0.7:
        caveats.append("Low confidence detection — treat the identification as a guess.")
    if perception.evidence is Evidence.ILLUSTRATIVE:
        caveats.append("Illustrative demonstration perception, not a live model result.")

    spoken, audit = safety.enforce(" ".join(parts), context="object")
    if audit.get("blocked"):
        caveats.extend(audit["blocked"])

    follow_ups = [
        "Would you like me to read the label aloud?",
        "Would you like me to describe its shape and colour in more detail?",
        "Is there another object you want me to identify?",
    ]
    return ObjectUnderstanding(
        spoken=spoken,
        label=label,
        attributes=knowledge["attributes"] if knowledge else [],
        label_text=label_text,
        follow_ups=follow_ups,
        caveats=caveats,
        perception=perception,
    )

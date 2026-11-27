"""Small text utilities shared by the spoken-output composer.

Spoken output has different requirements from written output: numbers should be
words (screen readers and TTS engines both handle them better), and every
sentence must start with a capital so that prosody is natural.
"""
from __future__ import annotations

import re

SMALL_NUMBERS = {
    0: "zero", 1: "one", 2: "two", 3: "three", 4: "four", 5: "five", 6: "six",
    7: "seven", 8: "eight", 9: "nine", 10: "ten", 11: "eleven", 12: "twelve",
}


def number_word(value: int) -> str:
    return SMALL_NUMBERS.get(value, str(value))


def sentence_case(text: str) -> str:
    """Capitalise the first alphabetic character of every sentence."""
    out = re.sub(r"(^\s*|[.!?]\s+)([a-z])", lambda m: m.group(1) + m.group(2).upper(), text)
    return out.strip()


def numbers_to_words(text: str) -> str:
    def repl(match: re.Match[str]) -> str:
        try:
            return number_word(int(match.group(0)))
        except ValueError:
            return match.group(0)

    return re.sub(r"\b\d{1,2}\b", repl, text)


def spoken(text: str) -> str:
    return sentence_case(numbers_to_words(text))

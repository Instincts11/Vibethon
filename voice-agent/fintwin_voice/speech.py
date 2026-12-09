"""Turn routing and text shaping for speech. Pure functions, no LiveKit imports."""

from __future__ import annotations

import re
from enum import Enum

MAX_SPOKEN_CHARS = 600


class Utterance(str, Enum):
    EMPTY = "empty"
    GREETING = "greeting"
    ACK = "ack"  # "ok", "got it": the user is still here
    THANKS = "thanks"  # "thank you", "thanks a lot": a closing; warm farewell, call ends
    GOODBYE = "goodbye"  # "bye", "that's all", "I'm done": warm farewell, call ends
    HELP = "help"
    UNCLEAR = "unclear"
    QUESTION = "question"


_GREETINGS = {
    "hi",
    "hello",
    "hey",
    "hii",
    "hey there",
    "hi there",
    "hello there",
    "good morning",
    "good afternoon",
    "good evening",
    "namaste",
    "yo",
    "hey fintwin",
    "hi fintwin",
    "hello fintwin",
}
# Acknowledgements: the user is still here and may ask more.
_ACKS = {
    "ok",
    "okay",
    "got it",
    "nice",
    "perfect",
    "alright",
    "all right",
    "awesome",
    "great",
    "cool",
    "fine",
    "i see",
    "understood",
    "makes sense",
    "good",
    "very good",
    "wow",
}
# Ending a conversation. Matched anywhere in a short turn, so "okay thank you so
# much for your help" or "great, that's all for today, bye" are all closings.
_THANKS_WORDS = ("thank", "thanks", "thx", "appreciate", "cheers", "dhanyavad", "shukriya")
_BYE_PHRASES = (
    "bye",
    "goodbye",
    "good bye",
    "see you",
    "see ya",
    "take care",
    "good night",
    "goodnight",
    "have a nice day",
    "have a good day",
    "have a great day",
    "that's all",
    "thats all",
    "that is all",
    "that's it",
    "thats it",
    "that will be all",
    "that'll be all",
    "i'm done",
    "im done",
    "i am done",
    "nothing else",
    "no more questions",
    "nothing more",
    "end call",
    "end the call",
    "hang up",
    "stop listening",
    "end session",
    "talk later",
    "catch you later",
    "signing off",
    "i'm good now",
    "im good now",
    "i'm all set",
    "im all set",
    "all set",
    "that helps a lot",
    "that's helpful",
    "you've been helpful",
    "you were helpful",
)
# Bare commands that end the call only when said on their own.
_STOP_WORDS = {"stop", "end", "exit", "quit", "done", "no", "nope", "nah", "no thanks", "no thank you"}
# A closing never asks for anything: these words mean a question follows.
_ASKING = (
    "what",
    "how",
    "why",
    "which",
    "when",
    "where",
    "show",
    "tell me",
    "give me",
    "compare",
    "can you",
    "could you",
    "would you",
    "explain",
    "now",
    "but",
    "also",
    "and my",
)
_HELP = {
    "help",
    "what can you do",
    "what can i ask",
    "what can i ask you",
    "how does this work",
    "what do you do",
    "who are you",
    "what are you",
}
# Leading fillers that STT keeps ("um, hi") and that shouldn't change the routing.
_FILLERS = ("um", "uh", "hmm", "so", "okay so", "ok so", "well", "and")
# A turn made only of these is a noise or a hesitation: say nothing.
_NOISE_WORDS = {
    "um",
    "uh",
    "umm",
    "uhh",
    "hmm",
    "hm",
    "mm",
    "mmm",
    "mhm",
    "ah",
    "oh",
    "eh",
    "er",
    "erm",
    "huh",
    "uh huh",
    "noise",
    "inaudible",
    "silence",
    "music",
    "background noise",
    "cough",
    "laughter",
    "laughs",
    "breathing",
    "static",
    "blank_audio",
    "blank audio",
    "unintelligible",
}
# Words a cut-off question ends on: "how much did I", "what is my".
_DANGLING = {
    "i",
    "my",
    "the",
    "a",
    "an",
    "on",
    "of",
    "to",
    "for",
    "in",
    "at",
    "did",
    "is",
    "was",
    "what",
    "how",
    "much",
    "and",
    "or",
    "about",
    "with",
    "from",
    "me",
    "do",
    "does",
    "can",
    "much did",
    "are",
    "were",
    "spend",
    "spent",
    "show",
    "tell",
}
# One- or two-word turns that are still a clear finance question ("food?", "net worth").
_SHORT_TOPICS = (
    "spend",
    "spent",
    "spending",
    "expense",
    "income",
    "salary",
    "save",
    "saving",
    "savings",
    "budget",
    "net worth",
    "worth",
    "balance",
    "bill",
    "bills",
    "subscription",
    "subscriptions",
    "recurring",
    "food",
    "dining",
    "groceries",
    "grocery",
    "rent",
    "transport",
    "shopping",
    "utilities",
    "health",
    "score",
    "runway",
    "anomaly",
    "anomalies",
    "unusual",
    "report",
    "summary",
    "goal",
    "goals",
    "cash",
    "money",
    "breakdown",
    "breakup",
    "category",
    "categories",
    "swiggy",
    "zomato",
    "amazon",
    "netflix",
    "spotify",
    "uber",
    "forecast",
    "emi",
    "loan",
    "debt",
    "assets",
    "liabilities",
    "merchants",
    "merchant",
)


def normalize(text: str) -> str:
    cleaned = re.sub(r"[^\w\s']", " ", (text or "").lower())
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    for filler in _FILLERS:
        if cleaned.startswith(filler + " "):
            cleaned = cleaned[len(filler) + 1 :]
    return cleaned


def _looks_garbled(raw: str, norm: str) -> bool:
    """A transcript nobody could act on: mostly non-Latin script, or no real words."""
    letters = [ch for ch in raw if ch.isalpha()]
    if letters and sum(1 for ch in letters if ch.isascii()) / len(letters) < 0.6:
        return True  # STT drifted into another script on background speech
    words = norm.split()
    if not words:
        return False
    vowelless = sum(1 for w in words if len(w) > 2 and not re.search(r"[aeiouy]", w))
    repeated = len(words) >= 3 and len(set(words)) == 1
    return repeated or vowelless / len(words) > 0.5


def closing(norm: str) -> Utterance | None:
    """THANKS or GOODBYE when the turn ends the conversation, else None."""
    if norm in _STOP_WORDS:
        return Utterance.GOODBYE
    padded = f" {norm} "
    if len(norm.split()) > 14 or any(f" {word} " in padded for word in _ASKING):
        return None  # "thanks, now show my bills" is a question
    thanked = any(word in norm for word in _THANKS_WORDS)
    bye = any(phrase in norm for phrase in _BYE_PHRASES)
    if norm.startswith(("no thank", "no thanks", "nope", "nah")):
        return Utterance.GOODBYE  # declining "anything else?" is a goodbye, not a thank-you
    if thanked:
        return Utterance.THANKS
    if bye:
        return Utterance.GOODBYE
    return None


def classify(text: str) -> Utterance:
    """Route only exact short phrases; anything longer is a finance question.

    UNCLEAR means "I heard something but can't act on it": the agent asks the user
    to repeat instead of guessing, and nothing is added to the chat.
    """
    norm = normalize(text)
    if len(norm.replace(" ", "")) < 2:
        return Utterance.EMPTY
    if norm in _NOISE_WORDS or all(word in _NOISE_WORDS for word in norm.split()):
        return Utterance.EMPTY
    if _looks_garbled(text or "", norm):
        return Utterance.UNCLEAR
    ending = closing(norm)
    if ending:
        return ending
    if norm in _HELP or any(norm == f"{phrase} fintwin" for phrase in _HELP):
        return Utterance.HELP
    if norm in _GREETINGS:
        return Utterance.GREETING
    if norm in _ACKS:
        return Utterance.ACK
    words = norm.split()
    if len(words) <= 2 and not any(topic in norm for topic in _SHORT_TOPICS):
        return Utterance.UNCLEAR  # "the", "what", "a cat": not a question we can answer
    if len(words) <= 6 and (words[-1] in _DANGLING or " ".join(words[-2:]) in _DANGLING):
        return Utterance.UNCLEAR  # cut off mid-sentence: "how much did I spend on"
    return Utterance.QUESTION


UNCLEAR_REPLY = "Sorry, I didn't catch that. Could you say it again?"


def greeting(user_name: str) -> str:
    # One short line: it is spoken on every call, and costs a TTS request.
    who = f" {user_name}" if user_name else ""
    return f"Hi{who}, I'm listening. Ask me anything about your money."


def reply_for(kind: Utterance, user_name: str = "") -> str:
    who = f", {user_name}" if user_name else ""
    if kind is Utterance.GREETING:
        return "Hello! What would you like to know about your money?"
    if kind is Utterance.ACK:
        return "Glad that helps. Anything else about your money?"
    if kind is Utterance.THANKS:
        # Warm close: thank them back and invite them to return.
        return (
            f"You're very welcome{who}! It was a pleasure helping you with your money today. "
            "Come back anytime, I'm always here for you. Take care!"
        )
    if kind is Utterance.GOODBYE:
        return (
            f"Goodbye{who}, and thank you for talking with FinTwin! Your answers are saved in the chat. "
            "Come back anytime you want to check in on your money. Take care!"
        )
    if kind is Utterance.UNCLEAR:
        return UNCLEAR_REPLY
    if kind is Utterance.HELP:
        return (
            "You can ask things like: how much did I spend on food last month, "
            "why did my expenses go up, how much did I save, or what happens if my salary is delayed by a month."
        )
    return ""


_MD_PATTERNS = [
    (re.compile(r"```.*?```", re.S), " "),
    (re.compile(r"`([^`]*)`"), r"\1"),
    (re.compile(r"\*\*([^*]+)\*\*"), r"\1"),
    (re.compile(r"__([^_]+)__"), r"\1"),
    (re.compile(r"(?<!\w)\*([^*\n]+)\*(?!\w)"), r"\1"),
    (re.compile(r"\[([^\]]+)\]\([^)]+\)"), r"\1"),
    (re.compile(r"^\s{0,3}#{1,6}\s*", re.M), ""),
    (re.compile(r"^\s*(?:[-*•]|\d+[.)])\s+", re.M), ""),
]


def to_speech(answer: str, max_chars: int = MAX_SPOKEN_CHARS) -> str:
    """Make an engine answer pleasant to hear: no markdown, no symbols read aloud.

    Figures are left exactly as computed: TTS reads "₹12,400" and "18%"
    correctly, and rewriting numbers here would undo the engine's guarantees.
    """
    text = answer or ""
    for pattern, replacement in _MD_PATTERNS:
        text = pattern.sub(replacement, text)
    text = re.sub(r"\s+(?:vs\.?|v/s)\s+", " versus ", text, flags=re.I)
    text = text.replace("→", " to ").replace("≈", "about ").replace("~", "about ")
    text = re.sub(r"\s*\n+\s*", ". ", text)
    text = re.sub(r"\.\s*\.", ".", text)
    text = re.sub(r"\s+", " ", text).strip()
    if len(text) <= max_chars:
        return text
    # Cut at the last full sentence that fits; the full answer is on screen.
    cut = text[:max_chars]
    end = max(cut.rfind(". "), cut.rfind("! "), cut.rfind("? "))
    spoken = cut[: end + 1] if end > max_chars // 3 else cut.rsplit(" ", 1)[0] + "."
    return spoken + " The full answer is in the chat."

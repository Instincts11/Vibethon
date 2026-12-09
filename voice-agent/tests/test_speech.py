import pytest

from fintwin_voice.speech import MAX_SPOKEN_CHARS, Utterance, classify, greeting, reply_for, to_speech


@pytest.mark.parametrize(
    ("text", "kind"),
    [
        ("", Utterance.EMPTY),
        ("  .  ", Utterance.EMPTY),
        ("a", Utterance.EMPTY),
        ("Hi", Utterance.GREETING),
        ("Hello there!", Utterance.GREETING),
        ("Um, hello.", Utterance.GREETING),
        ("Thank you.", Utterance.THANKS),
        ("Okay.", Utterance.ACK),
        ("Got it", Utterance.ACK),
        ("Bye!", Utterance.GOODBYE),
        ("That's all, thanks.", Utterance.THANKS),
        ("Thanks, bye.", Utterance.THANKS),
        ("No thank you", Utterance.GOODBYE),  # declining "anything else?"
        # Endings in any wording close the conversation warmly.
        ("Thanks a lot!", Utterance.THANKS),
        ("Okay thank you so much for your help", Utterance.THANKS),
        ("Appreciate it", Utterance.THANKS),
        ("That's all I needed, thanks", Utterance.THANKS),
        ("Great, that's all for today, bye", Utterance.GOODBYE),
        ("I'm done", Utterance.GOODBYE),
        ("Have a nice day", Utterance.GOODBYE),
        ("Take care", Utterance.GOODBYE),
        ("Good night", Utterance.GOODBYE),
        ("See you later", Utterance.GOODBYE),
        # A thank-you followed by a question is a question.
        ("Thanks, but what about rent?", Utterance.QUESTION),
        ("Thank you, how much did I save?", Utterance.QUESTION),
        ("End call", Utterance.GOODBYE),
        ("What can you do?", Utterance.HELP),
        ("How much did I spend on food last month?", Utterance.QUESTION),
        # Contain a routing word but are real questions: must reach the engine.
        ("Should I stop my Netflix subscription?", Utterance.QUESTION),
        ("Hi, how much did I save last month?", Utterance.QUESTION),
        ("What happens if my salary stops for two months", Utterance.QUESTION),
        ("Thanks. Now show my category breakup", Utterance.QUESTION),
        # Hesitations and STT noise tags: say nothing at all.
        ("Um.", Utterance.EMPTY),
        ("uh huh", Utterance.EMPTY),
        ("[noise]", Utterance.EMPTY),
        ("(inaudible)", Utterance.EMPTY),
        # Heard something, can't act on it: ask again rather than guess.
        ("the", Utterance.UNCLEAR),
        ("What?", Utterance.UNCLEAR),
        ("a cat", Utterance.UNCLEAR),
        ("how much did I", Utterance.UNCLEAR),
        ("How much did I spend on", Utterance.UNCLEAR),
        ("what is my", Utterance.UNCLEAR),
        ("Is it?", Utterance.UNCLEAR),
        ("the the the", Utterance.UNCLEAR),
        ("xkcd brrt", Utterance.UNCLEAR),
        ("की आवाज़ नहीं", Utterance.UNCLEAR),
        # Short but clearly about money: answered straight away.
        ("Food?", Utterance.QUESTION),
        ("Net worth", Utterance.QUESTION),
        ("Savings?", Utterance.QUESTION),
        ("Any anomalies?", Utterance.QUESTION),
        ("my score", Utterance.QUESTION),
        ("Okay so how much did I save", Utterance.QUESTION),
        # Clear but off-topic: reaches the engine, which refuses it.
        ("Tell me a joke", Utterance.QUESTION),
        ("What's the weather today?", Utterance.QUESTION),
    ],
)
def test_classify(text: str, kind: Utterance) -> None:
    assert classify(text) is kind


def test_greeting_uses_first_name_only_when_known() -> None:
    assert greeting("Asha").startswith("Hi Asha,")
    assert greeting("").startswith("Hi, I'm listening")


def test_every_small_talk_kind_has_a_reply() -> None:
    for kind in (
        Utterance.GREETING,
        Utterance.ACK,
        Utterance.THANKS,
        Utterance.GOODBYE,
        Utterance.HELP,
        Utterance.UNCLEAR,
    ):
        assert reply_for(kind)
    assert reply_for(Utterance.UNCLEAR) == "Sorry, I didn't catch that. Could you say it again?"
    assert reply_for(Utterance.QUESTION) == ""


def test_to_speech_strips_markdown_but_keeps_figures_exact() -> None:
    answer = "**Food** spend was ₹12,400.50 vs ₹10,500 → up 18.1%.\n- Swiggy: ₹4,210\n- Zomato: ₹3,980"
    spoken = to_speech(answer)
    assert "*" not in spoken and "- " not in spoken and "→" not in spoken
    for figure in ("₹12,400.50", "₹10,500", "18.1%", "₹4,210", "₹3,980"):
        assert figure in spoken
    assert "versus" in spoken


def test_to_speech_shortens_long_answers_at_a_sentence() -> None:
    long_answer = " ".join(f"Sentence number {i} has a figure of ₹{i},000." for i in range(60))
    spoken = to_speech(long_answer)
    assert len(spoken) <= MAX_SPOKEN_CHARS + 40
    assert spoken.endswith("The full answer is in the chat.")
    assert "₹0,000." in spoken


def test_to_speech_handles_empty() -> None:
    assert to_speech("") == ""


def test_closings_are_warm_and_invite_the_user_back() -> None:
    thanks = reply_for(Utterance.THANKS, "Asha")
    assert thanks.startswith("You're very welcome, Asha!")
    assert "Come back anytime" in thanks
    bye = reply_for(Utterance.GOODBYE, "")
    assert bye.startswith("Goodbye, and thank you for talking with FinTwin!")
    assert "Come back anytime" in bye and "saved in the chat" in bye
    # An acknowledgement keeps the conversation going instead.
    assert reply_for(Utterance.ACK).endswith("Anything else about your money?")

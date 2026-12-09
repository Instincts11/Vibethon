from fintwin_voice import native_compat as nc


def test_sentence_split_keeps_amounts_and_offsets() -> None:
    text = "You spent ₹12,400.50 on food. That's 18.1% more!  Anything else?"
    joined, spans = nc.text_to_sentences_with_offsets(text)
    sentences = [text[s:e] for s, e in spans]
    assert sentences == ["You spent ₹12,400.50 on food.", "That's 18.1% more!", "Anything else?"]
    assert joined == "\n".join(sentences)


def test_sentence_split_without_terminal_punctuation() -> None:
    assert nc.text_to_sentences("no punctuation here") == "no punctuation here"
    assert nc.text_to_sentences("   ") == ""


def test_word_split_offsets() -> None:
    text = "Don't overspend, Asha."
    joined, spans = nc.text_to_words_with_offsets(text)
    assert [text[s:e] for s, e in spans] == ["Don't", "overspend", ",", "Asha", "."]
    assert joined == "Don't overspend , Asha ."


def test_install_is_a_noop_or_replaces_only_blocked_modules() -> None:
    replaced = nc.install()
    assert set(replaced) <= {"livekit.blingfire", "livekit.local_inference"}

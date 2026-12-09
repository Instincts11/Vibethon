"""Gemini STT that finalizes as soon as the user stops talking.

The LiveKit Gemini STT plugin (1.9.x) leaves end-of-utterance entirely to
Gemini's server-side detection and ignores LiveKit's flush, which the session
sends when local VAD sees the user stop speaking. Measured on the free tier,
Gemini then took 6-16 s to return the final transcript, so every answer
started that late.

Gemini's Live API has a documented signal for this: ``audio_stream_end``
"indicates the audio stream has ended"; Gemini finalizes the pending
transcript at once, and the next audio frame reopens the stream. This
subclass sends it on every flush. Everything else is the plugin's own code.
"""

from __future__ import annotations

import contextlib
from typing import Any

from livekit import rtc
from livekit.agents.language import LanguageCode
from livekit.agents.types import DEFAULT_API_CONNECT_OPTIONS, NOT_GIVEN, APIConnectOptions, NotGivenOr
from livekit.agents.utils import is_given
from livekit.plugins.google.beta import gemini_stt as _plugin


class RecognizeStream(_plugin.RecognizeStream):
    async def _send_loop(self, session: Any) -> None:
        sample_rate = self._opts.sample_rate
        async for data in self._input_ch:
            if isinstance(data, rtc.AudioFrame):
                pcm = data.data.tobytes()
                if pcm:
                    await session.send_realtime_input(
                        audio=_plugin.types.Blob(data=pcm, mime_type=f"audio/pcm;rate={sample_rate}")
                    )
            elif isinstance(data, self._FlushSentinel):
                # The user stopped talking (local VAD): finalize now.
                with contextlib.suppress(Exception):
                    await session.send_realtime_input(audio_stream_end=True)
        with contextlib.suppress(Exception):
            await session.send_realtime_input(audio_stream_end=True)


class STT(_plugin.STT):
    def stream(
        self,
        *,
        language: NotGivenOr[str] = NOT_GIVEN,
        conn_options: APIConnectOptions = DEFAULT_API_CONNECT_OPTIONS,
    ) -> RecognizeStream:
        opts = self._opts
        if is_given(language):
            opts = _plugin._STTOptions(
                model=opts.model,
                language=LanguageCode(language),
                language_codes=opts.language_codes,
                custom_vocabulary=opts.custom_vocabulary,
                sample_rate=opts.sample_rate,
                vertexai=opts.vertexai,
                project=opts.project,
                location=opts.location,
            )
        return RecognizeStream(
            stt=self,
            opts=opts,
            conn_options=conn_options,
            api_key=self._api_key,
            credentials=self._credentials,
            credentials_path=self._credentials_path,
            http_options=self._http_options,
        )

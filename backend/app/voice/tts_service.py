"""Text-to-speech with Gnani Timbre (REST, POST /api/v1/tts/inference).

Only the mentor's final, user-facing answer is synthesised. Long answers are split into sentence
chunks so the browser can start playing the first chunk while later ones are generated.
"""

from __future__ import annotations

import hashlib
import re
import time
from collections import OrderedDict
from dataclasses import dataclass

from .gnani_client import GnaniClient, GnaniError
from .voice_config import Language, resolve_speed, resolve_voice

MAX_CHUNK_CHARS = 280  # one synthesis request; keeps time-to-first-audio short
MAX_REQUEST_CHARS = 600  # hard cap per /synthesize call
MAX_ANSWER_CHARS = 2400  # cap on how much of one answer is ever read aloud
MP3_BITRATE = 64_000
SAMPLE_RATE = 24_000

_SENTENCE_END = re.compile(r"(?<=[.!?।])\s+")


def speakable_text(markdown: str) -> str:
    """Turn the mentor's lightweight Markdown into text that sounds natural when read aloud."""
    t = markdown
    t = re.sub(r"```.*?```", " ", t, flags=re.S)  # code blocks are not read out
    t = re.sub(r"\s*\[S\d+\]", "", t)  # citation markers
    t = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", t)  # links -> link text
    t = re.sub(r"[*_`#>]+", "", t)
    lines = []
    for line in t.splitlines():
        line = re.sub(r"^\s*(?:[-•]|\d+[.)])\s+", "", line).strip()
        if not line:
            continue
        if not re.search(r"[.!?।:]$", line):
            line += "."
        lines.append(line)
    t = " ".join(lines)
    t = re.sub(r"\s+", " ", t).strip()
    return t[:MAX_ANSWER_CHARS]


def chunk_text(text: str, max_chars: int = MAX_CHUNK_CHARS) -> list[str]:
    """Split on sentence boundaries (including the Devanagari danda), packing short sentences together."""
    chunks: list[str] = []
    current = ""
    for sentence in _SENTENCE_END.split(text):
        sentence = sentence.strip()
        if not sentence:
            continue
        while len(sentence) > max_chars:  # a single very long sentence: break at a comma or space
            cut = max(sentence.rfind(", ", 0, max_chars), sentence.rfind(" ", 0, max_chars))
            cut = cut if cut > max_chars // 3 else max_chars
            piece, sentence = sentence[:cut].strip(" ,"), sentence[cut:].strip(" ,")
            if current:
                chunks.append(current)
                current = ""
            chunks.append(piece)
        if current and len(current) + 1 + len(sentence) > max_chars:
            chunks.append(current)
            current = sentence
        else:
            current = f"{current} {sentence}".strip()
    if current:
        chunks.append(current)
    # The first chunk is what the learner waits for, so keep it to one sentence when possible.
    if chunks and len(chunks[0]) > 160:
        first = _SENTENCE_END.split(chunks[0], maxsplit=1)
        if len(first) == 2:
            chunks[0:1] = [first[0], first[1]]
    return chunks


@dataclass
class Speech:
    audio: bytes
    content_type: str
    voice: str
    cached: bool
    latency_ms: int
    est_audio_ms: int


class AudioCache:
    """Small in-memory LRU, scoped per user. Audio is never written to disk and expires quickly."""

    def __init__(self, max_items: int = 128, max_bytes: int = 24 * 1024 * 1024, ttl_seconds: int = 1800) -> None:
        self.max_items, self.max_bytes, self.ttl = max_items, max_bytes, ttl_seconds
        self._items: OrderedDict[str, tuple[float, bytes, str]] = OrderedDict()
        self._bytes = 0

    @staticmethod
    def key(user_id: str, *parts: object) -> str:
        return hashlib.sha256("\x1f".join([user_id, *map(str, parts)]).encode()).hexdigest()

    def get(self, key: str) -> tuple[bytes, str] | None:
        hit = self._items.get(key)
        if not hit:
            return None
        ts, audio, ctype = hit
        if time.monotonic() - ts > self.ttl:
            self._drop(key)
            return None
        self._items.move_to_end(key)
        return audio, ctype

    def put(self, key: str, audio: bytes, ctype: str) -> None:
        if key in self._items:
            self._drop(key)
        self._items[key] = (time.monotonic(), audio, ctype)
        self._bytes += len(audio)
        while self._items and (len(self._items) > self.max_items or self._bytes > self.max_bytes):
            self._drop(next(iter(self._items)))

    def _drop(self, key: str) -> None:
        item = self._items.pop(key, None)
        if item:
            self._bytes -= len(item[1])


audio_cache = AudioCache()


async def synthesize(client: GnaniClient, user_id: str, text: str, lang: Language, voice: str | None, speed: float | None) -> Speech:
    text = text.strip()
    if not text:
        raise GnaniError("invalid", "Nothing to read aloud.")
    model = client.cfg.tts_model
    voice_id = resolve_voice(model, lang, voice)
    speed_val = resolve_speed(model, speed)
    key = AudioCache.key(user_id, model, voice_id, lang.tts_language, speed_val, text)
    est_ms = int(len(text) / 15 * 1000)  # ~15 characters per second of speech, for usage estimates
    hit = audio_cache.get(key)
    if hit:
        return Speech(hit[0], hit[1], voice_id, True, 0, est_ms)
    body = {
        "text": text,
        "voice": voice_id,
        "model": model,
        "language": lang.tts_language,
        "speed": speed_val,
        "audio_config": {"sample_rate": SAMPLE_RATE, "num_channels": 1, "sample_width": 2, "encoding": "linear_pcm", "container": "mp3", "bitrate": "64k"},
    }
    resp = await client.post(client.cfg.tts_url, op="tts", json=body)
    ctype = resp.content_type.split(";")[0].strip() or "audio/mpeg"
    if not resp.content or not ctype.startswith("audio/"):
        raise GnaniError("failed", "The speech service returned no audio.")
    audio_cache.put(key, resp.content, ctype)
    est_ms = int(len(resp.content) * 8 / MP3_BITRATE * 1000) if ctype == "audio/mpeg" else est_ms
    return Speech(resp.content, ctype, voice_id, False, resp.latency_ms, est_ms)

"""Speech-to-text with Gnani Prisma (REST, POST /stt/v3).

This is request/response transcription of a recorded clip (push-to-talk), not real-time streaming.
Gnani also documents a WebSocket stream; it needs raw PCM frames sent at real-time cadence through
a backend proxy and is left for a later phase.
"""

from __future__ import annotations

import json
import struct
from dataclasses import dataclass

from .gnani_client import GnaniClient, GnaniError
from .voice_config import SQL_KEYTERMS, Language

MAX_AUDIO_BYTES = 3 * 1024 * 1024  # 30 s of 16 kHz 16-bit mono WAV is ~0.96 MB; compressed formats are smaller
MAX_SECONDS = 30.0  # documented Prisma REST limit per clip
MIN_SECONDS = 0.3

# Content types accepted by Prisma REST (WAV, MP3, OGG, FLAC, AAC, M4A).
ALLOWED_TYPES = {
    "audio/wav": "wav", "audio/x-wav": "wav", "audio/wave": "wav", "audio/vnd.wave": "wav",
    "audio/mpeg": "mp3", "audio/mp3": "mp3",
    "audio/ogg": "ogg", "application/ogg": "ogg",
    "audio/flac": "flac", "audio/x-flac": "flac",
    "audio/aac": "aac", "audio/x-aac": "aac",
    "audio/mp4": "m4a", "audio/x-m4a": "m4a", "audio/m4a": "m4a",
}


class AudioValidationError(ValueError):
    def __init__(self, message: str, status: int = 422) -> None:
        super().__init__(message)
        self.status = status


def sniff_format(data: bytes) -> str | None:
    """Identify the container from magic bytes; the client-declared type alone is not trusted."""
    if data[:4] == b"RIFF" and data[8:12] == b"WAVE":
        return "wav"
    if data[:3] == b"ID3" or (len(data) > 1 and data[0] == 0xFF and data[1] & 0xE0 == 0xE0 and data[1] & 0x06 != 0):
        return "mp3"
    if data[:4] == b"OggS":
        return "ogg"
    if data[:4] == b"fLaC":
        return "flac"
    if data[4:8] == b"ftyp":
        return "m4a"
    if len(data) > 1 and data[0] == 0xFF and data[1] & 0xF6 == 0xF0:
        return "aac"
    return None


def wav_duration(data: bytes) -> float | None:
    """Duration of a PCM WAV from its header, or None if the header can't be read."""
    try:
        pos = 12
        rate = channels = bits = None
        while pos + 8 <= len(data):
            chunk_id, size = data[pos : pos + 4], struct.unpack("<I", data[pos + 4 : pos + 8])[0]
            if chunk_id == b"fmt ":
                channels, rate = struct.unpack("<HI", data[pos + 10 : pos + 16])
                bits = struct.unpack("<H", data[pos + 22 : pos + 24])[0]
            elif chunk_id == b"data" and rate and channels and bits:
                size = min(size, len(data) - pos - 8)
                return size / (rate * channels * (bits // 8))
            pos += 8 + size + (size & 1)
    except struct.error:
        return None
    return None


def validate_audio(data: bytes, content_type: str | None) -> tuple[str, float | None]:
    """Returns (format, duration_seconds|None). Raises AudioValidationError with a user-facing message."""
    if not data:
        raise AudioValidationError("No audio was received. Hold the microphone button and speak.")
    if len(data) > MAX_AUDIO_BYTES:
        raise AudioValidationError("That recording is too large. Keep questions under 30 seconds.", 413)
    declared = ALLOWED_TYPES.get((content_type or "").split(";")[0].strip().lower())
    sniffed = sniff_format(data)
    if not sniffed or (declared and declared != sniffed and {declared, sniffed} != {"aac", "m4a"}):
        raise AudioValidationError("Unsupported audio format. Use WAV, MP3, OGG, FLAC, AAC or M4A.", 415)
    duration = wav_duration(data) if sniffed == "wav" else None
    if duration is not None:
        if duration > MAX_SECONDS + 0.5:
            raise AudioValidationError("Recordings can be at most 30 seconds. Try a shorter question.", 413)
        if duration < MIN_SECONDS:
            raise AudioValidationError("That was too short to understand. Hold the button while you speak.")
    return sniffed, duration


@dataclass
class Transcript:
    text: str
    detected_language: str | None
    duration_ms: int | None
    latency_ms: int
    model: str


async def transcribe(client: GnaniClient, audio: bytes, fmt: str, lang: Language, duration: float | None) -> Transcript:
    cfg = client.cfg
    v3 = cfg.stt_v3
    form: dict[str, str] = {"language_code": lang.stt_language_code}
    if v3:
        form["model"] = "prisma-v3.0"
        form["format"] = lang.stt_format
        form["keyterms"] = json.dumps(SQL_KEYTERMS)
    else:
        # Prisma v2.5 doesn't support codemix or multi-language codes; fall back to the first code.
        form["language_code"] = lang.stt_language_code.split(",")[0]
        form["format"] = "verbatim"
    mime = {"wav": "audio/wav", "mp3": "audio/mpeg", "ogg": "audio/ogg", "flac": "audio/flac", "aac": "audio/aac", "m4a": "audio/mp4"}[fmt]
    resp = await client.post(cfg.stt_url, op="stt", files={"audio_file": (f"question.{fmt}", audio, mime)}, data=form)
    try:
        body = resp.json()
    except ValueError as e:
        raise GnaniError("failed", "The speech service returned an unreadable response.") from e
    if not isinstance(body, dict) or body.get("success") is False:
        raise GnaniError("failed", "The speech service couldn't transcribe that clip.")
    text = body.get("transcript")
    if text is None and isinstance(body.get("output"), dict):  # Prisma v2.5 shape
        text = body["output"].get("literal")
    return Transcript(
        text=(text or "").strip(),
        detected_language=body.get("detected_language_code"),
        duration_ms=int(duration * 1000) if duration is not None else None,
        latency_ms=resp.latency_ms,
        model=str(body.get("model") or cfg.stt_model),
    )

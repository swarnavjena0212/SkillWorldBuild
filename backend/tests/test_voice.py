"""Voice integration tests. Gnani is replaced by an httpx.MockTransport; no real API calls are made."""

import json
import struct

import httpx
import pytest

from app.routers import voice as voice_router
from app.voice import gnani_client
from app.voice.gnani_client import GnaniClient, should_retry
from app.voice.stt_service import validate_audio, AudioValidationError
from app.voice.tts_service import audio_cache, chunk_text, speakable_text
from app.voice.voice_config import VoiceSettings
from tests.conftest import attempt, register


def wav(seconds: float = 1.0, rate: int = 16000) -> bytes:
    n = int(seconds * rate)
    data = b"\x00\x00" * n
    return b"RIFF" + struct.pack("<I", 36 + len(data)) + b"WAVEfmt " + struct.pack("<IHHIIHH", 16, 1, 1, rate, rate * 2, 2, 16) + b"data" + struct.pack("<I", len(data)) + data


class FakeGnani:
    """Records calls and answers like the documented API."""

    def __init__(self, stt_status=200, tts_status=200, stt_text="How will SQL help me in a real job?", fail_first: int = 0):
        self.calls: list[dict] = []
        self.stt_status, self.tts_status, self.stt_text, self.fail_first = stt_status, tts_status, stt_text, fail_first

    def __call__(self, request: httpx.Request) -> httpx.Response:
        assert request.headers["X-API-Key-ID"] == "test-key"
        path = request.url.path
        self.calls.append({"path": path, "body": request.content})
        if self.fail_first:
            self.fail_first -= 1
            return httpx.Response(429, json={"detail": {"error_code": "RATE_LIMITED", "message": "Only 1 active request is allowed at a time."}})
        if path == "/stt/v3":
            if self.stt_status != 200:
                return httpx.Response(self.stt_status, json={"success": False, "error": {"type": "SERVICE_UNAVAILABLE", "message": "down"}})
            return httpx.Response(200, json={"success": True, "request_id": "r1", "transcript": self.stt_text, "model": "prisma-v3.0", "detected_language_code": "en-IN"})
        if path == "/api/v1/tts/inference":
            if self.tts_status != 200:
                return httpx.Response(self.tts_status, json={"success": False, "message": "We are facing technical difficulties.", "status_code": self.tts_status})
            body = json.loads(request.content)
            assert body["model"] and body["voice"] and body["audio_config"]["container"] == "mp3"
            return httpx.Response(200, content=b"ID3fake-mp3-" + body["text"].encode(), headers={"content-type": "audio/mpeg"})
        return httpx.Response(404)


@pytest.fixture()
def gnani(monkeypatch):
    cfg = VoiceSettings(api_key="test-key", base_url="https://api.vachana.ai", enabled=True)
    fake = FakeGnani()
    GnaniClient.BACKOFF = (0, 0, 0)
    gnani_client.set_client(GnaniClient(cfg, transport=httpx.MockTransport(lambda r: fake(r))))
    monkeypatch.setattr(voice_router, "voice_settings", cfg)
    audio_cache._items.clear()
    audio_cache._bytes = 0
    yield fake
    gnani_client.set_client(None)


# ---------- pure helpers ----------

def test_speakable_text_strips_markdown_and_citations():
    out = speakable_text("**What your data shows:**\n- You use `LEFT JOIN` well [S1]\n- Practise GROUP BY [S2]")
    assert "[S1]" not in out and "**" not in out and "`" not in out
    assert "LEFT JOIN" in out and out.endswith(".")


def test_chunking_keeps_order_and_limits_size():
    text = " ".join(f"Sentence number {i} explains a join." for i in range(30))
    chunks = chunk_text(text, max_chars=120)
    assert all(len(c) <= 120 for c in chunks)
    assert " ".join(chunks).replace("  ", " ") == text
    hindi = "यह पहला वाक्य है। यह दूसरा वाक्य है।"
    assert len(chunk_text(hindi, max_chars=20)) == 2


def test_retry_policy_never_retries_uncertain_outcomes():
    assert should_retry(429, None) and should_retry(503, None)
    assert not should_retry(500, None) and not should_retry(504, None) and not should_retry(400, None)
    assert should_retry(None, httpx.ConnectError("x"))
    assert not should_retry(None, httpx.ReadTimeout("x"))  # Gnani may already be processing (and billing) it


def test_audio_validation():
    assert validate_audio(wav(1), "audio/wav")[0] == "wav"
    with pytest.raises(AudioValidationError):
        validate_audio(wav(31), "audio/wav")  # over the documented 30 s limit
    with pytest.raises(AudioValidationError):
        validate_audio(b"\x1aE\xdf\xa3webm-not-supported", "audio/webm")
    with pytest.raises(AudioValidationError):
        validate_audio(b"RIFF....WAVE", "audio/mpeg")  # declared type must match the bytes


# ---------- endpoints ----------

def test_config_without_key_falls_back_to_text(client_factory):
    c = client_factory()
    register(c, "voice-off@example.com")
    cfg = c.get("/api/voice/config").json()
    assert cfg["available"] is False and "GNANI_API_KEY" in cfg["reason"]
    assert {"en", "hi", "hinglish"} <= {lang["id"] for lang in cfg["languages"]}
    r = c.post("/api/voice/synthesize", json={"text": "Hello"})
    assert r.status_code == 503 and "by text" in r.json()["detail"]


def test_voice_requires_sign_in(client_factory):
    c = client_factory()
    assert c.get("/api/voice/config").status_code == 401
    assert c.post("/api/voice/synthesize", json={"text": "hi"}).status_code == 401
    assert c.post("/api/mentor/voice-chat", data={"transcript": "hi"}).status_code == 401


def test_synthesize_caches_per_user(client_factory, gnani):
    c = client_factory()
    register(c, "tts@example.com")
    r1 = c.post("/api/voice/synthesize", json={"text": "SQL powers every dashboard."})
    assert r1.status_code == 200 and r1.headers["content-type"] == "audio/mpeg"
    assert r1.headers["cache-control"] == "private, no-store"
    r2 = c.post("/api/voice/synthesize", json={"text": "SQL powers every dashboard."})
    assert r2.content == r1.content and r2.headers["x-voice-cached"] == "1"
    assert len([x for x in gnani.calls if "tts" in x["path"]]) == 1
    other = client_factory()
    register(other, "tts-other@example.com")
    other.post("/api/voice/synthesize", json={"text": "SQL powers every dashboard."})
    assert len([x for x in gnani.calls if "tts" in x["path"]]) == 2  # cache never crosses users


def test_rate_limited_is_retried_then_succeeds(client_factory, gnani):
    gnani.fail_first = 1
    c = client_factory()
    register(c, "busy@example.com")
    assert c.post("/api/voice/synthesize", json={"text": "Retry me."}).status_code == 200
    assert len(gnani.calls) == 2


def test_tts_server_error_is_not_retried(client_factory, gnani):
    gnani.tts_status = 500
    c = client_factory()
    register(c, "tts-down@example.com")
    r = c.post("/api/voice/synthesize", json={"text": "Hello there."})
    assert r.status_code == 502
    assert len(gnani.calls) == 1
    usage = c.get("/api/voice/usage").json()["usage"]
    assert usage["tts"]["failed"] == 1


def test_transcribe_sends_documented_fields(client_factory, gnani):
    c = client_factory()
    register(c, "stt@example.com")
    r = c.post("/api/voice/transcribe", files={"audio": ("q.wav", wav(1.2), "audio/wav")}, data={"language": "hinglish"})
    assert r.status_code == 200, r.text
    assert r.json()["transcript"].startswith("How will SQL")
    sent = gnani.calls[0]["body"].decode("latin-1")
    for field in ('name="audio_file"', 'name="language_code"', "hi-IN,en-IN", "codemix", "PostgreSQL"):
        assert field in sent


def test_stt_unavailable_returns_text_fallback_message(client_factory, gnani):
    gnani.stt_status = 503
    c = client_factory()
    register(c, "stt-down@example.com")
    r = c.post("/api/voice/transcribe", files={"audio": ("q.wav", wav(1), "audio/wav")})
    assert r.status_code == 503 and "typed" in r.json()["detail"]
    assert len(gnani.calls) == 3  # 503 means "not processed", so it was retried


def test_voice_chat_uses_mentor_and_learner_context(client_factory, gnani):
    c = client_factory()
    register(c, "voicechat@example.com")
    c.post("/api/learning/events", json=[attempt("j1", "LEFT JOIN", "joins", False, ["Keeps unmatched rows"])] * 2)
    r = c.post("/api/mentor/voice-chat", files={"audio": ("q.wav", wav(1), "audio/wav")}, data={"request_id": "abc123", "language": "en"})
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["question"].startswith("How will SQL")
    assert body["message"]["role"] == "assistant" and body["message"]["channel"] == "voice"
    assert body["speech"]["chunks"] and all("[S" not in ch for ch in body["speech"]["chunks"])
    # Same request id again: replayed, not re-transcribed or re-answered.
    again = c.post("/api/mentor/voice-chat", files={"audio": ("q.wav", wav(1), "audio/wav")}, data={"request_id": "abc123"})
    assert again.json()["message"]["id"] == body["message"]["id"]
    assert len([x for x in gnani.calls if "stt" in x["path"]]) == 1
    # Voice and text share one conversation history.
    history = c.get("/api/mentor/history").json()
    assert [m["role"] for m in history][-2:] == ["user", "assistant"]


def test_preferences_and_disable(client_factory, gnani):
    c = client_factory()
    register(c, "prefs@example.com")
    p = c.put("/api/voice/preferences", json={"language": "hi", "voice": "Rekha"}).json()
    assert p["language"] == "hi" and p["voice"] == "Rekha"
    assert c.put("/api/voice/preferences", json={"voice": "NotAVoice"}).status_code == 422
    c.put("/api/voice/preferences", json={"enabled": False})
    assert c.post("/api/voice/synthesize", json={"text": "hi"}).status_code == 403
    assert c.get("/api/voice/config").json()["preferences"]["enabled"] is False

"""Voice endpoints: Gnani handles the voice, the existing SkillSprint mentor handles the intelligence.

    audio --(Prisma STT)--> transcript --(LangGraph mentor + RAG + learner context)--> answer
          --(Timbre TTS, sentence chunks)--> audio

Privacy:
* Gnani credentials stay on the server; the browser only talks to these authenticated endpoints.
* Recordings are held in memory for one request and discarded. They are never stored, logged or
  given a URL. Synthesised audio is streamed back with `Cache-Control: no-store` and only kept in a
  short-lived, per-user in-memory cache.
* Voice is never used to identify or verify anyone.
"""

from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, File, Form, HTTPException, Response, UploadFile, status
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel, Field
from sqlalchemy import Integer, cast, func, select
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import User, VoicePreference, VoiceUsage
from ..security import get_current_user
from ..voice.gnani_client import GnaniError, get_client
from ..voice.guards import chat_limiter, record_usage, stt_limiter, tts_limiter, voice_chat_dedupe
from ..voice.stt_service import MAX_AUDIO_BYTES, MAX_SECONDS, AudioValidationError, transcribe, validate_audio
from ..voice.tts_service import MAX_REQUEST_CHARS, chunk_text, speakable_text, synthesize
from ..voice.voice_config import LANGUAGES, SPEEDS, language, resolve_voice, voice_settings, voices_for

router = APIRouter(prefix="/api/voice", tags=["voice"])
mentor_voice = APIRouter(prefix="/api/mentor", tags=["mentor"])

_HTTP_FOR_KIND = {
    "not_configured": (503, "Voice isn't set up on this server yet. You can keep chatting by text."),
    "auth": (503, "The voice service rejected this server's credentials. Text chat still works."),
    "forbidden": (503, "This server's voice key doesn't include that service. Text chat still works."),
    "credits": (503, "The voice service has run out of credit. Text chat still works."),
    "rate_limited": (429, "The voice service is busy. Please try again in a moment."),
    "invalid": (422, "The voice service couldn't process that request."),
    "too_long": (413, "Recordings can be at most 30 seconds. Try a shorter question."),
    "unavailable": (503, "The voice service is unavailable right now. Your question can still be typed."),
    "timeout": (504, "The voice service took too long. Please try again or type your question."),
    "failed": (502, "The voice service couldn't complete that request. Please try again."),
}


def _raise(e: GnaniError) -> None:
    code, msg = _HTTP_FOR_KIND.get(e.kind, (502, "The voice service failed."))
    raise HTTPException(code, msg) from e


def _prefs(db: Session, user: User) -> VoicePreference:
    p = db.get(VoicePreference, user.id)
    if p is None:
        p = VoicePreference(user_id=user.id, enabled=True, language=language(None).id, voice=None, speed=1.0, autoplay=True)
    return p


def _prefs_out(p: VoicePreference) -> dict:
    lang = language(p.language)
    return {"enabled": p.enabled, "language": lang.id, "voice": resolve_voice(voice_settings.tts_model, lang, p.voice), "speed": p.speed, "autoplay": p.autoplay}


def _require_voice(p: VoicePreference) -> None:
    if not p.enabled:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Voice is switched off in your settings.")


@router.get("/config")
def config(user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    cfg = voice_settings
    model = cfg.tts_model
    reason = None
    if not cfg.enabled:
        reason = "Voice features are disabled on this server."
    elif not cfg.api_key:
        reason = "No GNANI_API_KEY is configured, so speech recognition and playback are unavailable. Text chat works as usual."
    return {
        "available": cfg.configured,
        "reason": reason,
        "provider": "Gnani (Prisma STT, Timbre TTS)",
        "stt": {"model": cfg.stt_model, "max_seconds": MAX_SECONDS, "max_bytes": MAX_AUDIO_BYTES, "upload_format": "audio/wav", "sample_rate": 16000, "streaming": False},
        "tts": {"model": model, "max_chars": MAX_REQUEST_CHARS, "speeds": SPEEDS.get(model, [1.0]), "format": "audio/mpeg"},
        "languages": [{"id": lang.id, "label": lang.label, "native": lang.native, "stt": True, "tts": True} for lang in LANGUAGES.values()],
        "voices": {lang.id: voices_for(model, lang) for lang in LANGUAGES.values()},
        "preferences": _prefs_out(_prefs(db, user)),
        "verified": "Endpoints, languages and voices checked against docs.gnani.ai (Dec 2026).",
    }


class PrefsIn(BaseModel):
    enabled: bool | None = None
    language: str | None = Field(default=None, max_length=16)
    voice: str | None = Field(default=None, max_length=40)
    speed: float | None = Field(default=None, ge=0.5, le=1.5)
    autoplay: bool | None = None


@router.put("/preferences")
def save_prefs(body: PrefsIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    p = _prefs(db, user)
    if body.language is not None:
        if body.language not in LANGUAGES:
            raise HTTPException(422, "Unsupported language")
        p.language = body.language
    if body.voice is not None:
        if body.voice not in {v["id"] for v in voices_for(voice_settings.tts_model, language(p.language))}:
            raise HTTPException(422, "That voice isn't available for the selected language")
        p.voice = body.voice
    elif body.language is not None:
        p.voice = resolve_voice(voice_settings.tts_model, language(p.language), p.voice)
    for field in ("enabled", "speed", "autoplay"):
        val = getattr(body, field)
        if val is not None:
            setattr(p, field, val)
    db.add(p)
    db.commit()
    return _prefs_out(p)


async def _read_audio(audio: UploadFile) -> tuple[bytes, str, float | None]:
    data = await audio.read(MAX_AUDIO_BYTES + 1)
    try:
        fmt, duration = validate_audio(data, audio.content_type)
    except AudioValidationError as e:
        raise HTTPException(e.status, str(e)) from e
    return data, fmt, duration


async def _transcribe(db: Session, user: User, audio: UploadFile, lang_id: str | None) -> dict:
    stt_limiter.check(user.id)
    data, fmt, duration = await _read_audio(audio)
    try:
        t = await transcribe(get_client(), data, fmt, language(lang_id), duration)
    except GnaniError as e:
        record_usage(db, user.id, "stt", ok=False, error_kind=e.kind, audio_ms=int(duration * 1000) if duration else None)
        _raise(e)
    finally:
        del data  # the recording is never kept
    record_usage(db, user.id, "stt", ok=True, latency_ms=t.latency_ms, audio_ms=t.duration_ms)
    return {"transcript": t.text, "detected_language": t.detected_language, "duration_ms": t.duration_ms, "latency_ms": t.latency_ms}


@router.post("/transcribe")
async def transcribe_endpoint(audio: UploadFile = File(...), language_id: str | None = Form(default=None, alias="language"), user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    p = _prefs(db, user)
    _require_voice(p)
    return await _transcribe(db, user, audio, language_id or p.language)


class SynthIn(BaseModel):
    text: str = Field(min_length=1, max_length=MAX_REQUEST_CHARS)
    language: str | None = Field(default=None, max_length=16)
    voice: str | None = Field(default=None, max_length=40)


@router.post("/synthesize")
async def synthesize_endpoint(body: SynthIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> Response:
    p = _prefs(db, user)
    _require_voice(p)
    tts_limiter.check(user.id)
    lang = language(body.language or p.language)
    try:
        speech = await synthesize(get_client(), user.id, body.text, lang, body.voice or p.voice, p.speed)
    except GnaniError as e:
        record_usage(db, user.id, "tts", ok=False, error_kind=e.kind, chars=len(body.text))
        _raise(e)
    record_usage(db, user.id, "tts", ok=True, latency_ms=speech.latency_ms, audio_ms=speech.est_audio_ms, chars=len(body.text), cached=speech.cached)
    return Response(
        content=speech.audio,
        media_type=speech.content_type,
        headers={"Cache-Control": "private, no-store", "X-Voice": speech.voice, "X-Voice-Cached": "1" if speech.cached else "0"},
    )


class SpeakPlanIn(BaseModel):
    text: str = Field(min_length=1, max_length=8000)


@router.post("/plan")
def speak_plan(body: SpeakPlanIn, user: User = Depends(get_current_user)) -> dict:
    """Splits an answer into the sentence chunks the browser should synthesise, in order."""
    return {"chunks": chunk_text(speakable_text(body.text))}


@router.get("/usage")
def usage(user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    """This user's own voice usage (counts and timings only; no audio or text is stored)."""
    rows = db.execute(
        select(VoiceUsage.kind, VoiceUsage.ok, func.count(), func.coalesce(func.sum(VoiceUsage.audio_ms), 0), func.coalesce(func.avg(VoiceUsage.latency_ms), 0), func.sum(cast(VoiceUsage.cached, Integer)))
        .where(VoiceUsage.user_id == user.id)
        .group_by(VoiceUsage.kind, VoiceUsage.ok)
    ).all()
    out: dict[str, dict] = {}
    for kind, ok, count, audio_ms, avg_latency, cached in rows:
        k = out.setdefault(kind, {"requests": 0, "failed": 0, "audio_seconds": 0.0, "avg_latency_ms": 0, "cached": 0})
        k["requests"] += count
        if not ok:
            k["failed"] += count
        else:
            k["audio_seconds"] += round(audio_ms / 1000, 1)
            k["avg_latency_ms"] = int(avg_latency)
            k["cached"] += int(cached or 0)
    cost = None
    if voice_settings.stt_cost_per_minute is not None or voice_settings.tts_cost_per_minute is not None:
        stt_min = out.get("stt", {}).get("audio_seconds", 0) / 60
        tts_min = out.get("tts", {}).get("audio_seconds", 0) / 60
        cost = round(stt_min * (voice_settings.stt_cost_per_minute or 0) + tts_min * (voice_settings.tts_cost_per_minute or 0), 4)
    return {"usage": out, "estimated_cost": cost, "cost_note": None if cost is not None else "Gnani doesn't publish per-minute prices in its API docs; set GNANI_STT_COST_PER_MINUTE / GNANI_TTS_COST_PER_MINUTE to estimate costs."}


@mentor_voice.post("/voice-chat")
async def voice_chat(
    audio: UploadFile | None = File(default=None),
    transcript: str | None = Form(default=None, max_length=2000),
    language_id: str | None = Form(default=None, alias="language"),
    request_id: str | None = Form(default=None, max_length=64),
    speak: bool = Form(default=True),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Voice turn: (audio -> transcript) -> the existing mentor workflow -> answer + speech plan.

    Audio for the answer is then fetched chunk by chunk from /api/voice/synthesize so the learner
    hears the first sentence while the rest is generated, and can interrupt at any point.
    """
    p = _prefs(db, user)
    _require_voice(p)
    chat_limiter.check(user.id)
    lang_id = language_id or p.language
    key = f"{user.id}:{request_id or uuid.uuid4().hex}"
    replay = voice_chat_dedupe.start(key)
    if replay is not None:
        return replay
    result = None
    try:
        heard = None
        if audio is not None:
            heard = await _transcribe(db, user, audio, lang_id)
            question = heard["transcript"]
        else:
            question = (transcript or "").strip()
        if not question:
            raise HTTPException(422, "I couldn't hear a question in that recording. Please try again a little closer to the microphone.")
        from .mentor import answer_and_store  # local import avoids a router import cycle

        message = await run_in_threadpool(answer_and_store, db, user, question, lang_id, "voice")
        lang = language(lang_id)
        result = {
            "question": question,
            "heard": heard,
            "message": message,
            "speech": {
                "enabled": speak and voice_settings.configured,
                "language": lang.id,
                "voice": resolve_voice(voice_settings.tts_model, lang, p.voice),
                "chunks": chunk_text(speakable_text(message["content"])) if speak else [],
            },
        }
        record_usage(db, user.id, "voice_chat", ok=True, chars=len(message["content"]))
        return result
    finally:
        voice_chat_dedupe.finish(key, result)

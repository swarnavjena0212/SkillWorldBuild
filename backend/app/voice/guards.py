"""Per-user rate limits, duplicate-request protection and usage recording for voice endpoints."""

from __future__ import annotations

import time
from collections import defaultdict, deque
from typing import Any

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from ..models import VoiceUsage


class SlidingWindowLimiter:
    def __init__(self, limit: int, window_seconds: float) -> None:
        self.limit, self.window = limit, window_seconds
        self._hits: dict[str, deque[float]] = defaultdict(deque)

    def check(self, key: str) -> None:
        now = time.monotonic()
        q = self._hits[key]
        while q and q[0] < now - self.window:
            q.popleft()
        if len(q) >= self.limit:
            raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, "You're sending voice requests too quickly. Please wait a moment.")
        q.append(now)


stt_limiter = SlidingWindowLimiter(12, 60)  # questions per minute
tts_limiter = SlidingWindowLimiter(60, 60)  # sentence chunks per minute
chat_limiter = SlidingWindowLimiter(10, 60)


class RequestDeduper:
    """Rejects a request id that is still running and replays the result of one that just finished.

    Protects against double-submits (double clicks, client retries on a slow network) that would
    otherwise pay for the same transcription and answer twice.
    """

    def __init__(self, ttl_seconds: float = 120) -> None:
        self.ttl = ttl_seconds
        self._running: set[str] = set()
        self._done: dict[str, tuple[float, Any]] = {}

    def _prune(self) -> None:
        cutoff = time.monotonic() - self.ttl
        for k in [k for k, (ts, _) in self._done.items() if ts < cutoff]:
            del self._done[k]

    def start(self, key: str) -> Any | None:
        """Returns a cached result for a finished duplicate; raises 409 for one still in flight."""
        self._prune()
        if key in self._done:
            return self._done[key][1]
        if key in self._running:
            raise HTTPException(status.HTTP_409_CONFLICT, "This question is already being answered.")
        self._running.add(key)
        return None

    def finish(self, key: str, result: Any | None) -> None:
        self._running.discard(key)
        if result is not None:
            self._done[key] = (time.monotonic(), result)


voice_chat_dedupe = RequestDeduper()


def record_usage(db: Session, user_id: str, kind: str, *, ok: bool, latency_ms: int = 0, error_kind: str | None = None, audio_ms: int | None = None, chars: int | None = None, cached: bool = False) -> None:
    db.add(VoiceUsage(user_id=user_id, kind=kind, ok=ok, error_kind=error_kind, latency_ms=latency_ms, audio_ms=audio_ms, chars=chars, cached=cached))
    db.commit()

"""Reusable HTTP client for the Gnani (Vachana) speech APIs.

Responsibilities: authentication, concurrency control, timeouts, safe retries, error mapping and
metadata-only logging. Audio and text content are never logged.
"""

from __future__ import annotations

import asyncio
import logging
import time
from dataclasses import dataclass
from typing import Any

import httpx

from .voice_config import VoiceSettings, voice_settings

log = logging.getLogger("skillsprint.voice")


class GnaniError(Exception):
    """A failed Gnani call, mapped to a small set of kinds the API layer understands.

    kind: not_configured | auth | credits | forbidden | rate_limited | invalid | too_long |
          unavailable | timeout | failed
    """

    def __init__(self, kind: str, message: str, status: int | None = None, code: str | None = None) -> None:
        super().__init__(message)
        self.kind = kind
        self.status = status
        self.code = code


@dataclass
class GnaniResponse:
    status: int
    content: bytes
    content_type: str
    latency_ms: int
    attempts: int

    def json(self) -> Any:
        import json

        return json.loads(self.content)


def _parse_error(r: httpx.Response) -> tuple[str | None, str]:
    """Gnani uses several error shapes; return (code, message) from whichever one we got."""
    try:
        body = r.json()
    except ValueError:
        return None, r.reason_phrase or "Unexpected response"
    if isinstance(body, dict):
        detail = body.get("detail")
        if isinstance(detail, dict):  # gateway: {"detail": {"error_code", "message"}}
            return detail.get("error_code"), str(detail.get("message") or detail.get("error_code") or "")
        if isinstance(detail, list):  # validation: {"detail": [...]}
            return "VALIDATION_ERROR", "Request validation failed"
        err = body.get("error")
        if isinstance(err, dict):  # envelope: {"success": false, "error": {"type", "message"}}
            return err.get("type"), str(err.get("message") or "")
        if isinstance(err, str):  # STT v3 gateway timeout: {"error", "code", "message"}
            return body.get("code"), str(body.get("message") or err)
        if body.get("message"):  # TTS flat: {"success": false, "message", "status_code"}
            return None, str(body["message"])
    return None, "Unexpected response"


def _kind_for(status: int, code: str | None) -> str:
    if status == 401:
        return "auth"
    if status == 402:
        return "credits"
    if status == 403:
        return "forbidden"
    if status == 429:
        return "rate_limited"
    if code == "MAX_AUDIO_DURATION_EXCEEDED":
        return "too_long"
    if status in (400, 413, 415, 422):
        return "invalid"
    if status == 503:
        return "unavailable"
    if status == 504:
        return "timeout"
    return "failed"


def should_retry(status: int | None, exc: Exception | None) -> bool:
    """Retry only when Gnani definitely did NOT process (and bill) the request.

    * Connection failures before the request was sent, and connect timeouts.
    * 429: the documented limit is one active request at a time, so the request was rejected.
    * 503: the service refused the request without processing it.
    Never retried: 500 / 504 / read timeouts. The audio may already have been processed, so a
    blind retry could double-charge and return a duplicate result.
    """
    if exc is not None:
        return isinstance(exc, (httpx.ConnectError, httpx.ConnectTimeout, httpx.PoolTimeout))
    return status in (429, 503)


class GnaniClient:
    MAX_ATTEMPTS = 3
    BACKOFF = (0.5, 1.0, 2.0)

    def __init__(self, cfg: VoiceSettings | None = None, transport: httpx.AsyncBaseTransport | None = None) -> None:
        self.cfg = cfg or voice_settings
        self._transport = transport
        # Gnani documents a single active request per key; queue locally instead of hitting 429.
        self._slots = asyncio.Semaphore(max(1, self.cfg.max_concurrency))

    @property
    def configured(self) -> bool:
        return self.cfg.configured

    async def post(self, url: str, *, op: str, json: dict | None = None, files: dict | None = None, data: dict | None = None, accept: str | None = None) -> GnaniResponse:
        if not self.configured:
            raise GnaniError("not_configured", "Voice services are not configured on this server.")
        headers = {"X-API-Key-ID": self.cfg.api_key or ""}
        if accept:
            headers["Accept"] = accept
        timeout = httpx.Timeout(self.cfg.timeout_seconds, connect=5.0)
        started = time.perf_counter()
        last_error: GnaniError | None = None
        async with self._slots:
            async with httpx.AsyncClient(timeout=timeout, transport=self._transport) as client:
                for attempt in range(1, self.MAX_ATTEMPTS + 1):
                    try:
                        r = await client.post(url, headers=headers, json=json, files=files, data=data)
                    except httpx.TimeoutException as e:
                        last_error = GnaniError("timeout", "The voice service took too long to respond.")
                        if should_retry(None, e) and attempt < self.MAX_ATTEMPTS:
                            await asyncio.sleep(self.BACKOFF[attempt - 1])
                            continue
                        break
                    except httpx.HTTPError as e:
                        last_error = GnaniError("unavailable", "Couldn't reach the voice service.")
                        if should_retry(None, e) and attempt < self.MAX_ATTEMPTS:
                            await asyncio.sleep(self.BACKOFF[attempt - 1])
                            continue
                        break
                    latency = int((time.perf_counter() - started) * 1000)
                    if r.is_success:
                        log.info("gnani %s ok status=%s attempts=%s latency_ms=%s bytes=%s", op, r.status_code, attempt, latency, len(r.content))
                        return GnaniResponse(r.status_code, r.content, r.headers.get("content-type", ""), latency, attempt)
                    code, message = _parse_error(r)
                    last_error = GnaniError(_kind_for(r.status_code, code), message, r.status_code, code)
                    if should_retry(r.status_code, None) and attempt < self.MAX_ATTEMPTS:
                        await asyncio.sleep(self.BACKOFF[attempt - 1])
                        continue
                    break
        assert last_error is not None
        log.warning("gnani %s failed kind=%s status=%s code=%s", op, last_error.kind, last_error.status, last_error.code)
        raise last_error


_client: GnaniClient | None = None


def get_client() -> GnaniClient:
    global _client
    if _client is None:
        _client = GnaniClient()
    return _client


def set_client(client: GnaniClient | None) -> None:
    """Test hook: swap in a client with a mock transport."""
    global _client
    _client = client

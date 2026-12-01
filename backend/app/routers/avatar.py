"""Avatar generation from a user photo.

Privacy guarantees:
* The photo is held in memory for the duration of this request only. It is never written to disk,
  the database or logs, and no URL to it exists.
* No face recognition, identity verification or biometric analysis is performed here.
* Without a configured image provider the photo is not processed at all, and the response says so.
"""

from __future__ import annotations

import base64
import logging

import httpx
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status

from ..config import settings
from ..models import User
from ..security import get_current_user

log = logging.getLogger("skillsprint.avatar")
router = APIRouter(prefix="/api/avatar", tags=["avatar"])

STYLES = {"cartoon3d", "minimal", "anime", "pixel"}
MAX_BYTES = 5 * 1024 * 1024
ALLOWED_TYPES = {"image/jpeg", "image/png", "image/webp"}


@router.get("/capabilities")
def capabilities(user: User = Depends(get_current_user)) -> dict:
    configured = settings.avatar_provider == "http" and bool(settings.avatar_api_url)
    return {"ai_generation": configured, "styles": sorted(STYLES)}


@router.post("/generate")
async def generate(
    style: str = Form(...),
    photo: UploadFile = File(...),
    user: User = Depends(get_current_user),
) -> dict:
    if style not in STYLES:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Unknown avatar style")
    if photo.content_type not in ALLOWED_TYPES:
        raise HTTPException(status.HTTP_415_UNSUPPORTED_MEDIA_TYPE, "Please use a JPG, PNG or WebP image")
    data = await photo.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        raise HTTPException(status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, "Image must be 5 MB or smaller")

    if settings.avatar_provider != "http" or not settings.avatar_api_url:
        del data  # discard immediately; nothing is processed or retained
        return {
            "mode": "illustrated",
            "photo_processed": False,
            "image": None,
            "message": "AI avatar generation isn't configured on this server, so your photo was not processed or stored. "
            "Your photo is shown next to the designer on this screen only, so you can match your face shape, skin tone, hair and features by eye.",
        }

    try:
        async with httpx.AsyncClient(timeout=60) as client:
            r = await client.post(
                settings.avatar_api_url,
                headers={"Authorization": f"Bearer {settings.avatar_api_key}"} if settings.avatar_api_key else {},
                files={"image": ("photo", data, photo.content_type)},
                data={"style": style},
            )
            r.raise_for_status()
            out_type = r.headers.get("content-type", "image/png").split(";")[0]
            image = f"data:{out_type};base64,{base64.b64encode(r.content).decode()}"
    except httpx.HTTPError as e:
        log.warning("Avatar provider failed: %s", type(e).__name__)
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, "The avatar service couldn't create an avatar right now. Try again or design one without a photo.") from e
    finally:
        del data
    return {"mode": "ai", "photo_processed": True, "image": image, "message": "Your illustrated avatar is ready. The original photo was not stored."}

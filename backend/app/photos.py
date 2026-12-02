"""Recipe photos stored on our own server.

Instagram/TikTok/Facebook thumbnail links are signed and expire after a few days (and refuse hotlinking),
so an imported recipe would lose its picture. We download the image once, at import time, into UPLOAD_DIR.
"""
from __future__ import annotations

import logging
import os
from typing import Optional

import httpx

log = logging.getLogger(__name__)
UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1"
MAX_BYTES = 12 * 1024 * 1024
EXT = {"image/jpeg": ".jpg", "image/jpg": ".jpg", "image/png": ".png", "image/webp": ".webp", "image/gif": ".gif", "image/avif": ".avif"}


def upload_dir() -> str:
    from . import social
    return social.UPLOAD_DIR


def is_local(url: Optional[str]) -> bool:
    return bool(url) and (url.startswith("/uploads/") or url.startswith("/static/") or url.startswith("/art/"))


def save_photo(url: Optional[str], recipe_id: str, referer: Optional[str] = None) -> Optional[str]:
    """Download an image and return its local URL (/uploads/recipe-<id>.jpg), or None if it can't be fetched."""
    if not url or is_local(url) or not url.startswith(("http://", "https://")):
        return None
    try:
        headers = {"User-Agent": UA, "Accept": "image/avif,image/webp,image/*,*/*;q=0.8"}
        if referer:
            headers["Referer"] = referer
        with httpx.Client(timeout=15, follow_redirects=True, headers=headers) as c:
            r = c.get(url)
        ctype = r.headers.get("content-type", "").split(";")[0].strip().lower()
        if r.status_code != 200 or not ctype.startswith("image/") or not r.content or len(r.content) > MAX_BYTES:
            log.info("photo not saved (%s %s) for %s", r.status_code, ctype, recipe_id)
            return None
        data, ext = r.content, EXT.get(ctype, ".jpg")
        data, ext = _shrink(data, ext)
        os.makedirs(upload_dir(), exist_ok=True)
        name = f"recipe-{recipe_id}{ext}"
        tmp = os.path.join(upload_dir(), name + ".tmp")
        with open(tmp, "wb") as f:
            f.write(data)
        os.replace(tmp, os.path.join(upload_dir(), name))
        return f"/uploads/{name}"
    except Exception as e:  # never break an import because of the picture
        log.warning("photo download failed for %s: %s", recipe_id, e)
        return None


def _shrink(data: bytes, ext: str) -> tuple[bytes, str]:
    """Resize to at most 900 px when Pillow is available (it isn't required)."""
    try:
        from io import BytesIO
        from PIL import Image
        im = Image.open(BytesIO(data))
        if max(im.size) <= 900 and ext in (".jpg", ".webp"):
            return data, ext
        im = im.convert("RGB")
        im.thumbnail((900, 900))
        out = BytesIO()
        im.save(out, "JPEG", quality=80, optimize=True, progressive=True)
        return out.getvalue(), ".jpg"
    except Exception:
        return data, ext


def refresh_from_source(source_url: str) -> Optional[str]:
    """A fresh thumbnail URL for a post (its old signed link may have expired)."""
    if not source_url:
        return None
    try:
        from .sources import detect_platform, fetch_web, VIDEO_PLATFORMS, _ytdlp_info
        if detect_platform(source_url) in VIDEO_PLATFORMS:
            info = _ytdlp_info(source_url)
            return info.get("thumbnail")
        return fetch_web(source_url).thumbnail_url
    except Exception as e:
        log.info("could not refresh thumbnail for %s: %s", source_url, e)
        return None


def repair_all(store, verbose: bool = True) -> dict:
    """Make every recipe's photo local: re-download the stored link, or ask the post for a fresh one."""
    stats = {"local": 0, "saved": 0, "refreshed": 0, "failed": 0}
    for row in store.q("SELECT id FROM recipes"):
        r = store.get_recipe(row["id"])
        if not r:
            continue
        if not r.thumbnail_url or is_local(r.thumbnail_url):
            stats["local"] += 1
            continue
        local = save_photo(r.thumbnail_url, r.id, r.source_url)
        how = "saved"
        if not local:
            fresh = refresh_from_source(r.source_url)
            local = save_photo(fresh, r.id, r.source_url) if fresh else None
            how = "refreshed"
        if local:
            store.save_recipe(r.model_copy(update={"thumbnail_url": local}))
            stats[how] += 1
        else:
            stats["failed"] += 1
        if verbose:
            print(f"{'ok ' if local else '-- '}{r.title[:50]}")
    return stats

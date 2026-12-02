"""HTTP API for the web app, the iOS app and the iOS Shortcut.

Accounts:   POST /auth/signup  /auth/login  /auth/logout,  GET /me
Imports:    POST /imports {url|text, group_id?} -> job (poll GET /imports/{id}), POST /imports/shortcut
Recipes:    GET /recipes?scope=all|mine|<group_id>, GET/PATCH/DELETE /recipes/{id}, /scaled, /shares,
            /cooks, /variations, /rating, /social
Groups:     /groups, /invites/{code}, /groups/join, /groups/{id}/activity|summary|ranking|events
Dinners:    /events/{id}, /vote, /close
Lists:      /lists, /lists/{id}/items, /items/{id}
Realtime:   GET /stream (Server-Sent Events)
"""
from __future__ import annotations

import logging
import os
import uuid
from typing import Optional

from fastapi import BackgroundTasks, Body, Depends, FastAPI, HTTPException
from fastapi.responses import FileResponse, PlainTextResponse
from fastapi.staticfiles import StaticFiles

from . import social
from .auth import make_auth
from .notify import Notifier
from . import mapper
from .models import ImportJob, ImportRequest
from .pipeline import now, run_job
from .realtime import broker
from .sources import extract_urls
from .store import Store
from .util import scale_quantity  # noqa: F401  (re-exported for tests/back-compat)

def create_app(db_path: Optional[str] = None, runner=run_job, notifier_factory=Notifier, weekly: bool = True) -> FastAPI:
    docs = os.getenv("ENABLE_DOCS") == "1"  # API docs off in production unless asked for
    from concurrent.futures import ThreadPoolExecutor
    import_pool = ThreadPoolExecutor(max_workers=int(os.getenv("IMPORT_WORKERS", "2")), thread_name_prefix="import")
    from starlette.middleware.gzip import GZipMiddleware
    app = FastAPI(title="Gohan", docs_url="/docs" if docs else None, redoc_url=None, openapi_url="/openapi.json" if docs else None)
    app.add_middleware(GZipMiddleware, minimum_size=1200, compresslevel=5)
    store = Store(db_path)
    current_user, signup, login, logout = make_auth(store)
    U = Depends(current_user)

    STATIC = os.path.join(os.path.dirname(__file__), "static")
    # Static files: versioned URLs (?v=...) can be cached for a year; everything else for a day.
    class CachedStatic(StaticFiles):
        def file_response(self, full_path, stat_result, scope, status_code=200):
            resp = super().file_response(full_path, stat_result, scope, status_code)
            resp.headers["Cache-Control"] = ("public, max-age=31536000, immutable" if scope.get("query_string")
                                             else "public, max-age=86400")
            return resp

    app.mount("/static", CachedStatic(directory=STATIC), name="static")
    os.makedirs(social.UPLOAD_DIR, exist_ok=True)
    app.mount("/uploads", StaticFiles(directory=social.UPLOAD_DIR), name="uploads")


    # Every build gets its own asset URLs (?v=<hash of the files>), so phones never keep an old app.js/app.css
    # from the browser's or the host's cache.
    def build_tag() -> str:
        import hashlib
        h = hashlib.sha1()
        for name in sorted(os.listdir(STATIC)):
            if name.endswith((".js", ".css", ".html", ".png", ".svg", ".webmanifest")):
                st = os.stat(os.path.join(STATIC, name))
                h.update(f"{name}:{st.st_size}:{int(st.st_mtime)}".encode())
        return h.hexdigest()[:10]

    @app.get("/", include_in_schema=False)
    def index():
        import re
        from fastapi.responses import HTMLResponse
        with open(os.path.join(STATIC, "index.html"), encoding="utf-8") as f:
            html = f.read()
        tag = build_tag()
        html = re.sub(r'(/static/[\w.-]+\.(?:js|css|png|svg|webmanifest))"', rf'\1?v={tag}"', html)
        return HTMLResponse(html, headers={"Cache-Control": "no-cache, must-revalidate"})


    # Browsers and iOS ask for these at the root, whatever the page says
    @app.get("/favicon.ico", include_in_schema=False)
    def favicon():
        return FileResponse(os.path.join(STATIC, "favicon-48.png"), media_type="image/png", headers={"Cache-Control": "public, max-age=86400"})

    @app.get("/apple-touch-icon.png", include_in_schema=False)
    @app.get("/apple-touch-icon-precomposed.png", include_in_schema=False)
    def touch_icon():
        return FileResponse(os.path.join(STATIC, "apple-touch-icon.png"), media_type="image/png", headers={"Cache-Control": "public, max-age=86400"})

    @app.get("/sw.js", include_in_schema=False)
    def service_worker():
        # Served from the root so the worker's scope covers the whole app.
        return FileResponse(os.path.join(STATIC, "sw.js"), media_type="text/javascript",
                            headers={"Cache-Control": "no-cache"})


    @app.get("/art/{name}.svg", include_in_schema=False)
    def dish_art(name: str, e: str = "🍽️", h: int = 20):
        """Illustrated plate for recipes without a photo (emoji on a plate over a warm colour)."""
        from fastapi.responses import Response
        from html import escape
        h = max(0, min(360, h))
        emoji = escape(e[:4])
        svg = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
<defs><radialGradient id="b" cx="35%" cy="30%" r="80%"><stop offset="0" stop-color="hsl({h} 80% 72%)"/><stop offset="1" stop-color="hsl({(h + 18) % 360} 70% 52%)"/></radialGradient>
<radialGradient id="p" cx="45%" cy="40%" r="60%"><stop offset="0" stop-color="#fffdf8"/><stop offset="1" stop-color="#efe6d8"/></radialGradient>
<filter id="s" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="14" stdDeviation="14" flood-color="#3a1a08" flood-opacity=".35"/></filter></defs>
<rect width="400" height="400" fill="url(#b)"/>
<circle cx="200" cy="200" r="150" fill="url(#p)" filter="url(#s)"/>
<circle cx="200" cy="200" r="112" fill="none" stroke="#e2d6c4" stroke-width="3"/>
<text x="200" y="200" font-size="150" text-anchor="middle" dominant-baseline="central" font-family="Apple Color Emoji,Segoe UI Emoji,Noto Color Emoji,sans-serif">{emoji}</text></svg>"""
        return Response(svg, media_type="image/svg+xml", headers={"Cache-Control": "public, max-age=604800"})

    @app.get("/health")
    def health():
        return {"ok": True}


    app.post("/auth/signup", status_code=201)(signup)
    app.post("/auth/login")(login)
    app.post("/auth/logout", status_code=204)(logout)

    notifier = notifier_factory(store)
    router = social.make_router(store, current_user, notifier)
    app.include_router(router)
    app.include_router(notifier.router(current_user))
    if weekly:
        notifier.start_weekly_scheduler(router.compute_summary)


    def _start_import(req: ImportRequest, bg: BackgroundTasks, user: dict) -> ImportJob:
        if not req.url and not req.text:
            raise HTTPException(400, "É necessário um URL ou texto.")
        job = ImportJob(id=uuid.uuid4().hex, status="queued", url=req.url, created_at=now(),
                        owner_id=user["id"], group_id=req.group_id)
        store.save_job(job)

        def on_saved(recipe):
            router.share_on_import(user["id"], recipe, req.group_id)
            broker.publish([user["id"]], {"kind": "import", "id": job.id})
            notifier.on_import_done(user["id"], recipe.id, recipe.title)
            if os.getenv("INGREDIENT_LLM_MAPPING", "1") == "1":
                mapper.map_with_llm(store, [i.name for i in recipe.ingredients])

        def on_failed(error):
            notifier.on_import_failed(user["id"], error)

        # Imports run on their own worker threads, not as response background tasks: behind Passenger/LiteSpeed
        # (WSGI) a background task keeps the HTTP response open until it finishes, so the phone would wait.
        if runner is run_job:
            import_pool.submit(runner, store, job, req.text, on_saved, on_failed)
        else:  # test doubles complete synchronously
            runner(store, job, req.text, on_saved, on_failed)
        return job


    @app.post("/imports", status_code=202)
    def create_import(req: ImportRequest, bg: BackgroundTasks, user=U) -> ImportJob:
        return _start_import(req, bg, user)


    @app.post("/imports/shortcut", response_class=PlainTextResponse)
    def shortcut_import(bg: BackgroundTasks, input: str = Body(..., embed=True), user=U) -> str:
        """For the iOS Shortcut: takes whatever the share sheet passed (URL or text) and
        replies with a one-line message for the notification."""
        urls = extract_urls(input)
        req = ImportRequest(url=urls[0]) if urls and len(input) < 300 else ImportRequest(text=input)
        _start_import(req, bg, user)
        return "A guardar a receita no Gohan…"


    @app.get("/imports/{jid}")
    def get_import(jid: str, user=U) -> ImportJob:
        job = store.get_job(jid)
        if not job or (job.owner_id and job.owner_id != user["id"]):
            raise HTTPException(404, "Não encontrado.")
        # On shared hosting the process can be stopped mid-import; a job nobody has touched for a while is dead.
        if job.status not in ("done", "failed"):
            from datetime import datetime, timezone
            last = job.updated_at or job.created_at
            try:
                idle = (datetime.now(timezone.utc) - datetime.fromisoformat(last)).total_seconds()
            except ValueError:
                idle = 0
            limit = 150 if job.status == "queued" else 300
            if idle > limit:
                job.status, job.error = "failed", ("A importação foi interrompida no servidor (demorou demasiado ou o processo "
                                                   "foi reiniciado). Tenta outra vez, ou cola a legenda no campo de texto.")
                store.save_job(job)
        return job

    app.state.store = store
    # Recipes imported before photos were stored locally: bring their pictures home, once, in the background.
    if weekly and os.getenv("PHOTO_REPAIR", "1") == "1":
        import threading

        def _repair():
            import time
            time.sleep(15)
            try:
                from .photos import repair_all
                repair_all(store, verbose=False)  # recipes already local are skipped quickly
            except Exception:
                logging.getLogger(__name__).exception("photo repair failed")
        threading.Thread(target=_repair, name="photo-repair", daemon=True).start()
    app.state.notifier = notifier
    return app


app = create_app()

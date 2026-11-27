"""AETHRIX application entry point.

    Author:  Ademola Emmanuel Tolulope · Elijah Digitals
    Mission: Beyond vision. Into independence.

Run locally:
    uvicorn app.main:app --reload --port 8000
"""
from __future__ import annotations

import logging
import time
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import JSONResponse

from app.api.routes import router
from app.core.config import settings

logging.basicConfig(
    level=getattr(logging, settings.log_level.upper(), logging.INFO),
    format="%(asctime)s %(levelname)s %(name)s :: %(message)s",
)
log = logging.getLogger("aethrix")

DESCRIPTION = """
**AETHRIX** — Assistive Environmental & Tactile-Haptic Reasoning Intelligence eXperience.

An advanced multimodal AI, spatial intelligence and human-centred assistive technology
ecosystem for blind and low-vision people.

### Safety contract
* AETHRIX never states that a crossing is safe.
* Metric distance, vehicle speed and direction are never fabricated.
* Any illustrative/demo data returned by this API is tagged `evidence: illustrative`.
* Every street description carries an explicit limitation statement.
"""


@asynccontextmanager
async def lifespan(app: FastAPI):
    from app.providers.registry import registry

    log.info("AETHRIX %s starting (%s)", settings.app_version, settings.environment)
    for info in registry.inventory().values():
        log.info("provider %-22s %-11s %s", info.name, info.state.value, info.detail)
    yield
    log.info("AETHRIX shutting down")


app = FastAPI(
    title="AETHRIX API",
    description=DESCRIPTION,
    version=settings.app_version,
    lifespan=lifespan,
    contact={"name": "Elijah Digitals", "url": "https://github.com/AdemolaTolulope/aethrix-ai"},
    license_info={"name": "MIT"},
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=False,
    allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)
app.add_middleware(GZipMiddleware, minimum_size=800)


@app.middleware("http")
async def timing_and_privacy(request: Request, call_next):
    started = time.perf_counter()
    response = await call_next(request)
    elapsed_ms = (time.perf_counter() - started) * 1000
    response.headers["X-AETHRIX-Processing-Ms"] = f"{elapsed_ms:.1f}"
    response.headers["X-AETHRIX-Safety-Policy"] = settings.safety_policy_version
    response.headers["Referrer-Policy"] = "no-referrer"
    response.headers["X-Content-Type-Options"] = "nosniff"
    # Log the route and duration only — never image content, transcripts or PII.
    log.info("%s %s %s %.1fms", request.method, request.url.path, response.status_code, elapsed_ms)
    return response


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    log.exception("Unhandled error on %s", request.url.path)
    return JSONResponse(
        status_code=500,
        content={"detail": "An internal error occurred. No personal data was recorded.",
                 "path": request.url.path},
    )


app.include_router(router, prefix=settings.api_prefix)


@app.get("/", tags=["system"], include_in_schema=False)
async def root():
    return {
        "name": "AETHRIX",
        "tagline": "BEYOND VISION. INTO INDEPENDENCE.",
        "version": settings.app_version,
        "docs": "/docs",
        "health": f"{settings.api_prefix}/system/health",
        "capabilities": f"{settings.api_prefix}/system/capabilities",
    }

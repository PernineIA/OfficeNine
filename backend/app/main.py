"""OfficeNine FastAPI application entry point."""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.db.session import create_db_tables

# Ensure all models are imported so SQLModel.metadata.create_all picks them up
import app.models.gateway_config  # noqa: F401

logging.basicConfig(level=getattr(logging, settings.log_level.upper(), logging.INFO))
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("OfficeNine starting up (env=%s)", settings.environment)
    if settings.db_auto_migrate:
        logger.info("Auto-creating database tables …")
        await create_db_tables()
    yield
    logger.info("OfficeNine shutting down")


app = FastAPI(
    title="OfficeNine",
    description="AI Agent Office Management API",
    version="0.1.0",
    lifespan=lifespan,
)

# CORS
origins = [o.strip() for o in settings.cors_origins.split(",") if o.strip()]
if origins:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

# Routes
from app.api.offices import router as offices_router  # noqa: E402
from app.api.agents import router as agents_router  # noqa: E402
from app.api.chat import router as chat_router  # noqa: E402
from app.api.gateway import router as gateway_router  # noqa: E402
from app.api.gateway_config import router as gateway_config_router  # noqa: E402

app.include_router(offices_router, prefix="/api/v1")
app.include_router(agents_router, prefix="/api/v1")
app.include_router(chat_router, prefix="/api/v1")
app.include_router(gateway_router, prefix="/api/v1")
app.include_router(gateway_config_router, prefix="/api/v1")


@app.get("/healthz")
async def healthz():
    return {"status": "ok"}

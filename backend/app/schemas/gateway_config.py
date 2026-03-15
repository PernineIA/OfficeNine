"""Schemas for gateway configuration."""

from __future__ import annotations

from pydantic import BaseModel


class GatewayConfigRead(BaseModel):
    id: str
    gateway_url: str
    gateway_token_set: bool  # never expose the raw token
    is_active: bool
    created_at: str
    updated_at: str


class GatewayConfigUpdate(BaseModel):
    gateway_url: str | None = None
    gateway_token: str | None = None

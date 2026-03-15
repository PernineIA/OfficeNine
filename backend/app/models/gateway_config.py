"""GatewayConfig model — stores gateway connection settings in the DB."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone

from sqlmodel import Field, SQLModel


class GatewayConfig(SQLModel, table=True):
    __tablename__ = "gateway_configs"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    gateway_url: str = Field(default="", max_length=500)
    gateway_token: str = Field(default="", max_length=500)
    is_active: bool = Field(default=True)

    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

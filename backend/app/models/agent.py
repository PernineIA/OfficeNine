"""Agent model — represents an AI agent in the system."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Optional

from sqlmodel import Field, SQLModel, Column
from sqlalchemy import Text


class Agent(SQLModel, table=True):
    __tablename__ = "agents"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    name: str = Field(max_length=120, index=True)
    description: str = Field(default="", sa_column=Column(Text))
    system_prompt: str = Field(default="", sa_column=Column(Text))
    model: str = Field(default="", max_length=120)
    status: str = Field(default="active", max_length=20)  # active | inactive
    avatar_url: str = Field(default="", max_length=500)

    # OpenClaw session key (if linked to a gateway session)
    gateway_session_key: Optional[str] = Field(default=None, max_length=200)

    office_id: Optional[uuid.UUID] = Field(default=None, foreign_key="offices.id", index=True)

    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

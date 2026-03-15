"""Agent request/response schemas."""

from __future__ import annotations

import uuid
from datetime import datetime

from pydantic import BaseModel, Field


class AgentCreate(BaseModel):
    name: str = Field(max_length=120)
    description: str = ""
    system_prompt: str = ""
    model: str = ""
    avatar_url: str = ""
    office_id: uuid.UUID | None = None
    gateway_session_key: str | None = None


class AgentUpdate(BaseModel):
    name: str | None = None
    description: str | None = None
    system_prompt: str | None = None
    model: str | None = None
    status: str | None = None
    avatar_url: str | None = None
    office_id: uuid.UUID | None = None
    gateway_session_key: str | None = None


class AgentRead(BaseModel):
    model_config = {"from_attributes": True}

    id: uuid.UUID
    name: str
    description: str
    system_prompt: str
    model: str
    status: str
    avatar_url: str
    office_id: uuid.UUID | None
    gateway_session_key: str | None
    created_at: datetime
    updated_at: datetime

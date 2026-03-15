"""Office request/response schemas."""

from __future__ import annotations

import uuid
from datetime import datetime

from pydantic import BaseModel, Field


class OfficeCreate(BaseModel):
    name: str = Field(max_length=120)
    description: str = ""
    icon: str = "building"


class OfficeUpdate(BaseModel):
    name: str | None = None
    description: str | None = None
    icon: str | None = None
    status: str | None = None


class OfficeRead(BaseModel):
    id: uuid.UUID
    name: str
    description: str
    icon: str
    status: str
    created_at: datetime
    updated_at: datetime


class OfficeReadWithAgents(OfficeRead):
    agents: list["AgentRead"] = []


from app.schemas.agent import AgentRead  # noqa: E402

OfficeReadWithAgents.model_rebuild()

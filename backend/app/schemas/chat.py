"""Chat request/response schemas."""

from __future__ import annotations

import uuid
from datetime import datetime

from pydantic import BaseModel


class ChatSend(BaseModel):
    content: str
    agent_id: uuid.UUID | None = None


class ChatMessageRead(BaseModel):
    model_config = {"from_attributes": True}

    id: uuid.UUID
    office_id: uuid.UUID | None
    agent_id: uuid.UUID | None
    role: str
    content: str
    session_key: str
    created_at: datetime

"""ChatMessage model — stores conversation history."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone

from typing import Optional

from sqlmodel import Field, SQLModel, Column
from sqlalchemy import Text


class ChatMessage(SQLModel, table=True):
    __tablename__ = "chat_messages"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    office_id: Optional[uuid.UUID] = Field(default=None, foreign_key="offices.id", index=True)
    agent_id: Optional[uuid.UUID] = Field(default=None, foreign_key="agents.id", index=True)

    role: str = Field(max_length=20)  # user | assistant | system
    content: str = Field(sa_column=Column(Text))
    session_key: str = Field(default="", max_length=200)

    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

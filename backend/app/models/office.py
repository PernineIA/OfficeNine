"""Office model — a team workspace grouping agents."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone

from sqlmodel import Field, SQLModel, Column
from sqlalchemy import Text


class Office(SQLModel, table=True):
    __tablename__ = "offices"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    name: str = Field(max_length=120, index=True)
    description: str = Field(default="", sa_column=Column(Text))
    icon: str = Field(default="building", max_length=60)
    status: str = Field(default="active", max_length=20)  # active | archived

    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

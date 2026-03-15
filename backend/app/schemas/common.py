"""Common response schemas."""

from pydantic import BaseModel


class OkResponse(BaseModel):
    ok: bool = True

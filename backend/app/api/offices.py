"""Office CRUD endpoints."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlmodel import select
from sqlmodel.ext.asyncio.session import AsyncSession


from app.db.session import get_session
from app.models.agent import Agent
from app.models.office import Office
from app.schemas.agent import AgentRead
from app.schemas.office import OfficeCreate, OfficeRead, OfficeReadWithAgents, OfficeUpdate

router = APIRouter(prefix="/offices", tags=["offices"])


@router.get("", response_model=list[OfficeRead])
async def list_offices(session: AsyncSession = Depends(get_session)):
    result = await session.exec(select(Office).order_by(Office.created_at.desc()))  # type: ignore[arg-type]
    return result.all()


@router.post("", response_model=OfficeRead, status_code=status.HTTP_201_CREATED)
async def create_office(payload: OfficeCreate, session: AsyncSession = Depends(get_session)):
    office = Office(**payload.model_dump())
    session.add(office)
    await session.commit()
    await session.refresh(office)
    return office


@router.get("/{office_id}", response_model=OfficeReadWithAgents)
async def get_office(office_id: uuid.UUID, session: AsyncSession = Depends(get_session)):
    office = await session.get(Office, office_id)
    if not office:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Office not found")
    agents_result = await session.exec(
        select(Agent).where(Agent.office_id == office_id).order_by(Agent.name)  # type: ignore[arg-type]
    )
    agents = agents_result.all()
    return OfficeReadWithAgents(
        **office.model_dump(),
        agents=[AgentRead.model_validate(a) for a in agents],
    )


@router.patch("/{office_id}", response_model=OfficeRead)
async def update_office(
    office_id: uuid.UUID,
    payload: OfficeUpdate,
    session: AsyncSession = Depends(get_session),
):
    office = await session.get(Office, office_id)
    if not office:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Office not found")
    data = payload.model_dump(exclude_unset=True)
    for key, value in data.items():
        setattr(office, key, value)
    office.updated_at = datetime.now(timezone.utc)
    session.add(office)
    await session.commit()
    await session.refresh(office)
    return office


@router.delete("/{office_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_office(office_id: uuid.UUID, session: AsyncSession = Depends(get_session)):
    office = await session.get(Office, office_id)
    if not office:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Office not found")
    await session.delete(office)
    await session.commit()

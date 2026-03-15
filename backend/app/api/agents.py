"""Agent CRUD endpoints."""

from __future__ import annotations

import asyncio
import logging
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlmodel import select
from sqlmodel.ext.asyncio.session import AsyncSession


from app.db.session import get_session
from app.models.agent import Agent
from app.models.chat import ChatMessage
from app.schemas.agent import AgentCreate, AgentRead, AgentUpdate
from app.schemas.chat import ChatMessageRead
from app.services.gateway_rpc import (
    GatewayError,
    get_chat_history,
    list_models as gw_list_models,
    send_chat_message,
)

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/agents", tags=["agents"])

# Fallback list when gateway is unreachable
_FALLBACK_MODELS = [
    {"id": "anthropic/claude-sonnet-4-20250514", "name": "Claude Sonnet 4", "provider": "anthropic"},
    {"id": "anthropic/claude-opus-4-20250514", "name": "Claude Opus 4", "provider": "anthropic"},
    {"id": "openai/gpt-4o", "name": "GPT-4o", "provider": "openai"},
    {"id": "openai/gpt-4.1", "name": "GPT-4.1", "provider": "openai"},
    {"id": "google/gemini-2.5-pro", "name": "Gemini 2.5 Pro", "provider": "google"},
]


def _parse_gateway_models(raw: object) -> list[dict]:
    """Transform the gateway models.list response into a flat list.

    The gateway returns something like:
    { providers: { anthropic: { models: [{id, name, ...}] }, ... } }
    We normalize it into [{id: 'provider/model-id', name, provider}, ...]
    """
    if not isinstance(raw, dict):
        return []

    models: list[dict] = []

    # Case 1: providers dict with nested models arrays
    providers = raw.get("providers") or {}
    if isinstance(providers, dict):
        for provider_id, provider_data in providers.items():
            if not isinstance(provider_data, dict):
                continue
            provider_models = provider_data.get("models") or []
            if not isinstance(provider_models, list):
                continue
            for m in provider_models:
                if not isinstance(m, dict) or not m.get("id"):
                    continue
                model_id = m["id"]
                full_id = f"{provider_id}/{model_id}" if "/" not in model_id else model_id
                models.append({
                    "id": full_id,
                    "name": m.get("name") or model_id,
                    "provider": provider_id,
                })

    # Case 2: flat models array
    if not models:
        flat = raw.get("models") or []
        if isinstance(flat, list):
            for m in flat:
                if not isinstance(m, dict) or not m.get("id"):
                    continue
                model_id = m["id"]
                provider = m.get("provider") or (model_id.split("/")[0] if "/" in model_id else "unknown")
                models.append({
                    "id": model_id,
                    "name": m.get("name") or model_id,
                    "provider": provider,
                })

    return models


@router.get("/models")
async def get_models():
    """Return available AI models from the OpenClaw gateway (models.list RPC)."""
    try:
        result = await gw_list_models()
        models = _parse_gateway_models(result)
        if models:
            return {"models": models, "source": "gateway"}
    except GatewayError as exc:
        logger.debug("models.list RPC failed, using fallback: %s", exc)

    return {"models": _FALLBACK_MODELS, "source": "fallback"}


@router.get("", response_model=list[AgentRead])
async def list_agents(
    office_id: uuid.UUID | None = None,
    session: AsyncSession = Depends(get_session),
):
    stmt = select(Agent).order_by(Agent.name)  # type: ignore[arg-type]
    if office_id:
        stmt = stmt.where(Agent.office_id == office_id)
    result = await session.exec(stmt)
    return result.all()


@router.post("", response_model=AgentRead, status_code=status.HTTP_201_CREATED)
async def create_agent(payload: AgentCreate, session: AsyncSession = Depends(get_session)):
    agent = Agent(**payload.model_dump())
    session.add(agent)
    await session.commit()
    await session.refresh(agent)
    return agent


@router.get("/{agent_id}", response_model=AgentRead)
async def get_agent(agent_id: uuid.UUID, session: AsyncSession = Depends(get_session)):
    agent = await session.get(Agent, agent_id)
    if not agent:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Agent not found")
    return agent


@router.patch("/{agent_id}", response_model=AgentRead)
async def update_agent(
    agent_id: uuid.UUID,
    payload: AgentUpdate,
    session: AsyncSession = Depends(get_session),
):
    agent = await session.get(Agent, agent_id)
    if not agent:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Agent not found")
    data = payload.model_dump(exclude_unset=True)
    for key, value in data.items():
        setattr(agent, key, value)
    agent.updated_at = datetime.now(timezone.utc)
    session.add(agent)
    await session.commit()
    await session.refresh(agent)
    return agent


@router.delete("/{agent_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_agent(agent_id: uuid.UUID, session: AsyncSession = Depends(get_session)):
    agent = await session.get(Agent, agent_id)
    if not agent:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Agent not found")
    await session.delete(agent)
    await session.commit()


@router.post("/{agent_id}/reset-session", response_model=AgentRead)
async def reset_agent_session(agent_id: uuid.UUID, session: AsyncSession = Depends(get_session)):
    """Reset the agent's gateway session so it re-sends the identity boot message."""
    agent = await session.get(Agent, agent_id)
    if not agent:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Agent not found")
    agent.gateway_session_key = None
    agent.updated_at = datetime.now(timezone.utc)
    session.add(agent)
    await session.commit()
    await session.refresh(agent)
    return agent


# ── Agent direct chat ──────────────────────────────────────────────

def _session_key_for(agent: Agent) -> str:
    return f"agent-{agent.id}"


async def _ensure_agent_initialized(agent: Agent, db: AsyncSession) -> str:
    """Ensure the agent's gateway session has received its identity boot message."""
    sk = _session_key_for(agent)

    if agent.gateway_session_key:
        return sk

    # Build identity message for individual chat (no office context)
    lines = [
        f"[INSTRUCCIONES DE SISTEMA — LEE ATENTAMENTE]",
        f"",
        f"Tu nombre es **{agent.name}**.",
        f"NO eres un asistente genérico. Eres un agente especializado con las siguientes instrucciones:",
    ]
    if agent.description:
        lines.append(f"")
        lines.append(f"Descripción: {agent.description}")
    if agent.system_prompt:
        lines.append(f"")
        lines.append(agent.system_prompt)
    lines.append(f"")
    lines.append(f"[FIN DE INSTRUCCIONES DE SISTEMA]")
    lines.append(f"")
    lines.append(f"Confirma brevemente: ¿cuál es tu nombre y cuál es tu especialidad?")

    logger.info("Sending identity boot for agent %s (session=%s)", agent.name, sk)
    try:
        await send_chat_message("\n".join(lines), session_key=sk)
        reply = await _poll_assistant_reply(sk, max_attempts=10, interval=2.0)
        logger.info("Identity ack from %s: %s", agent.name, (reply or "")[:100])
    except GatewayError as exc:
        logger.warning("Identity boot failed for %s: %s", agent.name, exc)

    agent.gateway_session_key = sk
    agent.updated_at = datetime.now(timezone.utc)
    db.add(agent)
    await db.commit()
    await db.refresh(agent)
    return sk


@router.get("/{agent_id}/chat", response_model=list[ChatMessageRead])
async def list_agent_messages(
    agent_id: uuid.UUID,
    limit: int = 50,
    session: AsyncSession = Depends(get_session),
):
    agent = await session.get(Agent, agent_id)
    if not agent:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Agent not found")
    result = await session.exec(
        select(ChatMessage)
        .where(ChatMessage.agent_id == agent_id, ChatMessage.office_id == None)  # noqa: E711
        .order_by(ChatMessage.created_at.desc())  # type: ignore[arg-type]
        .limit(limit)
    )
    messages = list(result.all())
    messages.reverse()
    return messages


class AgentChatSend(BaseModel):
    content: str


@router.post("/{agent_id}/chat", status_code=status.HTTP_201_CREATED)
async def send_agent_message(
    agent_id: uuid.UUID,
    payload: AgentChatSend,
    session: AsyncSession = Depends(get_session),
):
    agent = await session.get(Agent, agent_id)
    if not agent:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Agent not found")

    session_key = await _ensure_agent_initialized(agent, session)

    # Save user message
    user_msg = ChatMessage(
        office_id=None,
        agent_id=agent_id,
        role="user",
        content=payload.content,
        session_key=session_key,
        created_at=datetime.now(timezone.utc),
    )
    session.add(user_msg)
    await session.commit()
    await session.refresh(user_msg)

    # Forward to gateway — chat.send is async, returns {runId, status:"started"}
    # Then poll chat.history to get the assistant reply
    try:
        await send_chat_message(payload.content, session_key=session_key)

        # Poll for the assistant response (up to ~30s)
        assistant_text = await _poll_assistant_reply(session_key, max_attempts=15, interval=2.0)

        if assistant_text:
            assistant_msg = ChatMessage(
                office_id=None,
                agent_id=agent_id,
                role="assistant",
                content=assistant_text,
                session_key=session_key,
                created_at=datetime.now(timezone.utc),
            )
            session.add(assistant_msg)
            await session.commit()
            await session.refresh(assistant_msg)
            return {"user": _msg_dict(user_msg), "assistant": _msg_dict(assistant_msg)}

    except GatewayError as exc:
        logger.warning("Gateway chat.send failed: %s", exc)

    return {"user": _msg_dict(user_msg), "assistant": None}


def _msg_dict(msg: ChatMessage) -> dict:
    return {
        "id": str(msg.id),
        "office_id": str(msg.office_id) if msg.office_id else None,
        "agent_id": str(msg.agent_id) if msg.agent_id else None,
        "role": msg.role,
        "content": msg.content,
        "session_key": msg.session_key,
        "created_at": msg.created_at.isoformat(),
    }


async def _poll_assistant_reply(session_key: str, max_attempts: int = 15, interval: float = 2.0) -> str | None:
    """Poll chat.history waiting for the last message to be from the assistant."""
    for _ in range(max_attempts):
        await asyncio.sleep(interval)
        try:
            history = await get_chat_history(session_key, limit=1)
        except GatewayError:
            continue
        if not isinstance(history, dict):
            continue
        messages = history.get("messages") or []
        if not messages:
            continue
        last = messages[-1]
        if last.get("role") != "assistant":
            continue
        # Extract text from content array
        content = last.get("content")
        if isinstance(content, str):
            return content
        if isinstance(content, list):
            parts = []
            for part in content:
                if isinstance(part, dict) and part.get("type") == "text":
                    parts.append(part.get("text", ""))
            if parts:
                return "\n".join(parts)
    return None


@router.get("/{agent_id}/chat/history")
async def get_agent_gateway_history(
    agent_id: uuid.UUID,
    session: AsyncSession = Depends(get_session),
):
    agent = await session.get(Agent, agent_id)
    if not agent:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Agent not found")
    session_key = _session_key_for(agent)
    try:
        history = await get_chat_history(session_key)
    except GatewayError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc
    if isinstance(history, dict) and isinstance(history.get("messages"), list):
        return {"messages": history["messages"]}
    return {"messages": []}

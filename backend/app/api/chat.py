"""Chat endpoints — send messages and retrieve history."""

from __future__ import annotations

import asyncio
import logging
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlmodel import select
from sqlmodel.ext.asyncio.session import AsyncSession


from app.db.session import get_session
from app.models.agent import Agent
from app.models.chat import ChatMessage
from app.models.office import Office
from app.schemas.chat import ChatMessageRead, ChatSend
from app.services.gateway_rpc import (
    GatewayError,
    get_chat_history,
    send_chat_message,
)

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/offices/{office_id}/chat", tags=["chat"])


def _session_key_for(agent: Agent) -> str:
    """Deterministic gateway session key for an agent."""
    return f"agent-{agent.id}"


def _build_identity_message(agent: Agent, office: Office, peers: list[Agent]) -> str:
    """Build the first-time identity message that teaches the agent who it is."""
    peer_names = [p.name for p in peers if p.id != agent.id]
    peers_text = ", ".join(peer_names) if peer_names else "ninguno por ahora"

    lines = [
        f"[INSTRUCCIONES DE SISTEMA — LEE ATENTAMENTE]",
        f"",
        f"Tu nombre es **{agent.name}**.",
        f"Trabajas en la oficina **{office.name}**.",
        f"Tus compañeros de oficina son: {peers_text}.",
        f"Cuando alguien te pregunte quién eres, responde con tu nombre y tu rol.",
        f"Cuando te pregunten sobre tus compañeros, menciónalos por nombre.",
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
    lines.append(f"Confirma brevemente: ¿cuál es tu nombre y en qué oficina trabajas?")

    return "\n".join(lines)


async def _ensure_agent_initialized(
    agent: Agent, office: Office, peers: list[Agent], db: AsyncSession
) -> str:
    """Make sure the agent's gateway session exists and has received its identity.

    Returns the session key.  On first call the identity boot message is sent
    and we wait for the acknowledgement so the agent knows who it is.
    """
    sk = _session_key_for(agent)

    if agent.gateway_session_key:
        # Already initialized
        return sk

    # First time — send the identity boot message
    identity_msg = _build_identity_message(agent, office, peers)
    logger.info("Sending identity boot message for agent %s (session=%s)", agent.name, sk)

    try:
        await send_chat_message(identity_msg, session_key=sk)
        # Wait for the gateway to process the identity message
        reply = await _poll_assistant_reply(sk, max_attempts=10, interval=2.0)
        logger.info("Identity ack from %s: %s", agent.name, (reply or "")[:100])
    except GatewayError as exc:
        logger.warning("Identity boot failed for %s: %s", agent.name, exc)

    # Mark as initialized regardless (so we don't retry every message)
    agent.gateway_session_key = sk
    agent.updated_at = datetime.now(timezone.utc)
    db.add(agent)
    await db.commit()
    await db.refresh(agent)

    return sk


@router.get("", response_model=list[ChatMessageRead])
async def list_messages(
    office_id: uuid.UUID,
    limit: int = 50,
    session: AsyncSession = Depends(get_session),
):
    office = await session.get(Office, office_id)
    if not office:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Office not found")
    result = await session.exec(
        select(ChatMessage)
        .where(ChatMessage.office_id == office_id)
        .order_by(ChatMessage.created_at.desc())  # type: ignore[arg-type]
        .limit(limit)
    )
    messages = list(result.all())
    messages.reverse()
    return messages


@router.post("", status_code=status.HTTP_201_CREATED)
async def send_message(
    office_id: uuid.UUID,
    payload: ChatSend,
    session: AsyncSession = Depends(get_session),
):
    office = await session.get(Office, office_id)
    if not office:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Office not found")

    # Determine which agents to target
    if payload.agent_id:
        agent = await session.get(Agent, payload.agent_id)
        if not agent:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Agent not found")
        target_agents = [agent]
    else:
        # "All agents" — get all agents in this office
        result = await session.exec(
            select(Agent).where(Agent.office_id == office_id)
        )
        target_agents = list(result.all())

    if not target_agents:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No agents in this office",
        )

    # Save user message locally (once, with no specific agent)
    user_msg = ChatMessage(
        office_id=office_id,
        agent_id=payload.agent_id,
        role="user",
        content=payload.content,
        session_key="",
        created_at=datetime.now(timezone.utc),
    )
    session.add(user_msg)
    await session.commit()
    await session.refresh(user_msg)

    # Load all peers (for identity context)
    peer_result = await session.exec(
        select(Agent).where(Agent.office_id == office_id)
    )
    all_peers = list(peer_result.all())

    # Fan-out: send to each agent's gateway session in parallel and poll responses
    async def _send_and_poll(agent: Agent) -> str | None:
        sk = await _ensure_agent_initialized(agent, office, all_peers, session)
        logger.info("Agent %s session_key=%s — sending message...", agent.name, sk)
        try:
            send_result = await send_chat_message(payload.content, session_key=sk)
            logger.info("chat.send result for %s: %s", agent.name, send_result)
        except GatewayError as exc:
            logger.warning("Gateway chat.send FAILED for agent %s: %s", agent.name, exc)
            return None
        try:
            reply = await _poll_assistant_reply(sk, max_attempts=15, interval=2.0)
            logger.info("Poll result for %s: %s", agent.name, reply[:80] if reply else None)
            return reply
        except Exception as exc:
            logger.warning("Polling FAILED for agent %s: %s", agent.name, exc)
            return None

    results = await asyncio.gather(*[_send_and_poll(a) for a in target_agents])

    # Save each agent's response
    for agent, reply_text in zip(target_agents, results):
        if reply_text:
            assistant_msg = ChatMessage(
                office_id=office_id,
                agent_id=agent.id,
                role="assistant",
                content=reply_text,
                session_key=_session_key_for(agent),
                created_at=datetime.now(timezone.utc),
            )
            session.add(assistant_msg)

    await session.commit()

    return user_msg


@router.get("/history")
async def get_gateway_history(
    office_id: uuid.UUID,
    agent_id: uuid.UUID | None = None,
    session: AsyncSession = Depends(get_session),
):
    """Fetch chat history directly from the OpenClaw gateway."""
    office = await session.get(Office, office_id)
    if not office:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Office not found")

    agent: Agent | None = None
    if agent_id:
        agent = await session.get(Agent, agent_id)

    session_key = _session_key_for(agent) if agent else f"office-{office_id}"

    try:
        history = await get_chat_history(session_key)
    except GatewayError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc

    if isinstance(history, dict) and isinstance(history.get("messages"), list):
        return {"messages": history["messages"]}
    return {"messages": []}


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

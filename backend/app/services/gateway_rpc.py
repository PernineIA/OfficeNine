"""OpenClaw Gateway WebSocket RPC client.

One-shot request/response pattern: open WS → connect → send command → get response → close.

Gateway URL and token are read from the database (GatewayConfig table),
configured via the UI instead of environment variables.

Connect handshake follows the OpenClaw v3 protocol:
  1. Receive ``connect.challenge`` event with a nonce.
  2. Sign the nonce + metadata with an Ed25519 device keypair.
  3. Send ``connect`` request with ``device`` block containing the signature.
"""

from __future__ import annotations

import asyncio
import json
import logging
import sys
from typing import Any
from uuid import uuid4

import websockets
from websockets.exceptions import WebSocketException

from sqlmodel import select

from app.db.session import async_session_factory
from app.models.gateway_config import GatewayConfig
from app.services.device_identity import device_identity

logger = logging.getLogger(__name__)

PROTOCOL_VERSION = 3

CLIENT_ID = "gateway-client"
CLIENT_MODE = "backend"
CLIENT_VERSION = "0.1.0"
ROLE = "operator"
SCOPES = ["operator.read", "operator.write", "operator.admin"]


def _platform() -> str:
    if sys.platform == "win32":
        return "windows"
    if sys.platform == "darwin":
        return "macos"
    return "linux"


class GatewayError(RuntimeError):
    """Raised when the gateway call fails."""


async def _load_config() -> tuple[str, str]:
    """Load active gateway config from DB. Returns (url, token)."""
    async with async_session_factory() as session:
        stmt = select(GatewayConfig).where(GatewayConfig.is_active == True).limit(1)  # noqa: E712
        result = await session.exec(stmt)
        cfg = result.first()
    if not cfg or not cfg.gateway_url.strip():
        raise GatewayError("Gateway is not configured. Go to Gateway → Settings to set the URL.")
    return cfg.gateway_url.strip(), (cfg.gateway_token or "").strip()


async def _await_response(ws, request_id: str) -> object:
    while True:
        raw = await ws.recv()
        data = json.loads(raw)
        if data.get("type") == "res" and data.get("id") == request_id:
            if data.get("ok") is not None and not data.get("ok"):
                error = data.get("error", {}).get("message", "Gateway error")
                raise GatewayError(error)
            return data.get("payload")
        if data.get("id") == request_id:
            if data.get("error"):
                raise GatewayError(data["error"].get("message", "Gateway error"))
            return data.get("result")


async def _send_request(ws, method: str, params: dict[str, Any] | None) -> object:
    request_id = str(uuid4())
    message = {
        "type": "req",
        "id": request_id,
        "method": method,
        "params": params or {},
    }
    await ws.send(json.dumps(message))
    return await _await_response(ws, request_id)


async def _connect(ws, token: str) -> object:
    """Handle the full connect handshake (challenge → signed connect)."""
    # 1. Wait for connect.challenge event
    connect_nonce = ""
    try:
        raw = await asyncio.wait_for(ws.recv(), timeout=5)
        data = json.loads(raw)
        if data.get("type") == "event" and data.get("event") == "connect.challenge":
            connect_nonce = data.get("payload", {}).get("nonce", "")
    except (TimeoutError, Exception):
        pass

    if not connect_nonce:
        raise GatewayError("Gateway did not send a connect.challenge nonce.")

    # 2. Build signed device block
    platform = _platform()
    device_block = device_identity.sign_connect(
        nonce=connect_nonce,
        client_id=CLIENT_ID,
        client_mode=CLIENT_MODE,
        role=ROLE,
        scopes=SCOPES,
        token=token,
        platform=platform,
    )

    # 3. Send connect request
    connect_id = str(uuid4())
    params: dict[str, Any] = {
        "minProtocol": PROTOCOL_VERSION,
        "maxProtocol": PROTOCOL_VERSION,
        "client": {
            "id": CLIENT_ID,
            "version": CLIENT_VERSION,
            "platform": platform,
            "mode": CLIENT_MODE,
        },
        "role": ROLE,
        "scopes": SCOPES,
        "device": device_block,
    }
    if token:
        params["auth"] = {"token": token}

    frame = {
        "type": "req",
        "id": connect_id,
        "method": "connect",
        "params": params,
    }
    await ws.send(json.dumps(frame))
    return await _await_response(ws, connect_id)


async def gateway_call(method: str, params: dict[str, Any] | None = None) -> object:
    """Call an OpenClaw gateway RPC method (one-shot)."""
    gateway_url, gateway_token = await _load_config()
    logger.debug("gateway.rpc method=%s url=%s", method, gateway_url)
    try:
        async with websockets.connect(gateway_url, ping_interval=None) as ws:
            await _connect(ws, gateway_token)
            return await _send_request(ws, method, params)
    except GatewayError:
        raise
    except (TimeoutError, ConnectionError, OSError, WebSocketException) as exc:
        raise GatewayError(str(exc)) from exc


async def send_chat_message(
    message: str,
    *,
    session_key: str,
) -> object:
    """Send a chat message to a gateway session."""
    return await gateway_call(
        "chat.send",
        {
            "sessionKey": session_key,
            "message": message,
            "deliver": False,
            "idempotencyKey": str(uuid4()),
        },
    )


async def get_chat_history(session_key: str, limit: int | None = None) -> object:
    """Fetch chat history for a session."""
    params: dict[str, Any] = {"sessionKey": session_key}
    if limit is not None:
        params["limit"] = limit
    return await gateway_call("chat.history", params)


async def list_sessions() -> object:
    """List all gateway sessions."""
    return await gateway_call("sessions.list")


async def list_agents() -> object:
    """List agents available on the gateway."""
    return await gateway_call("agents.list")


async def list_models() -> object:
    """List models available on the gateway (models.list RPC)."""
    return await gateway_call("models.list")


async def get_config() -> object:
    """Get gateway configuration (config.get RPC)."""
    return await gateway_call("config.get")


async def create_session(
    *,
    model: str,
    system_prompt: str = "",
    name: str = "",
) -> object:
    """Create a new gateway session with a specific model and system prompt.

    Returns the session payload which includes the sessionKey.
    """
    params: dict[str, Any] = {"model": model}
    if system_prompt:
        params["systemPrompt"] = system_prompt
    if name:
        params["name"] = name
    return await gateway_call("sessions.create", params)


async def gateway_health() -> object:
    """Check gateway health."""
    return await gateway_call("health")

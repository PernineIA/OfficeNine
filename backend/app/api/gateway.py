"""Gateway status & management endpoints."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException, status


from app.services.gateway_rpc import (
    GatewayError,
    create_session,
    gateway_health,
    list_agents as gw_list_agents,
    list_models as gw_list_models,
    list_sessions as gw_list_sessions,
)

router = APIRouter(prefix="/gateway", tags=["gateway"])


@router.get("/health")
async def health():
    """Check OpenClaw gateway connectivity."""
    try:
        result = await gateway_health()
        return {"connected": True, "gateway": result}
    except GatewayError as exc:
        return {"connected": False, "error": str(exc)}


@router.get("/sessions")
async def sessions():
    """List gateway sessions."""
    try:
        result = await gw_list_sessions()
        if isinstance(result, dict):
            return {"sessions": result.get("sessions", [])}
        return {"sessions": []}
    except GatewayError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc


@router.get("/agents")
async def agents():
    """List agents available on the gateway."""
    try:
        result = await gw_list_agents()
        if isinstance(result, dict):
            return {"agents": result.get("agents", [])}
        return {"agents": []}
    except GatewayError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc


@router.get("/models")
async def models():
    """List models available on the gateway (via models.list RPC)."""
    try:
        result = await gw_list_models()
        return {"ok": True, "result": result}
    except GatewayError as exc:
        return {"ok": False, "error": str(exc), "result": None}


@router.post("/debug/create-session")
async def debug_create_session():
    """DEBUG round 3: test sessions.patch with 'key' and chat.inject with 'message'."""
    from app.services.gateway_rpc import gateway_call
    from uuid import uuid4
    results = {}

    sk = "test-patch-v3"

    # Step 0: Create the session first by sending a message
    try:
        r = await gateway_call("chat.send", {
            "sessionKey": sk,
            "message": "Hola",
            "deliver": False,
            "idempotencyKey": str(uuid4()),
        })
        results["step0-chat.send"] = {"ok": True, "result": str(r)[:300]}
    except GatewayError as exc:
        results["step0-chat.send"] = {"ok": False, "error": str(exc)}

    # Wait for session to be created
    import asyncio
    await asyncio.sleep(3)

    # Step 1: sessions.patch with 'key' — test all possible fields
    for test_name, patch_params in [
        ("patch-model", {"key": sk, "model": "gpt-5-mini"}),
        ("patch-thinkingLevel", {"key": sk, "thinkingLevel": "low"}),
        ("patch-systemPrompt", {"key": sk, "systemPrompt": "Tu nombre es Test"}),
        ("patch-system", {"key": sk, "system": "Tu nombre es Test"}),
        ("patch-instructions", {"key": sk, "instructions": "Tu nombre es Test"}),
        ("patch-name", {"key": sk, "name": "TestAgent"}),
        ("patch-verbose", {"key": sk, "verbose": True}),
    ]:
        try:
            r = await gateway_call("sessions.patch", patch_params)
            results[test_name] = {"ok": True, "result": str(r)[:500]}
        except GatewayError as exc:
            results[test_name] = {"ok": False, "error": str(exc)}

    # Step 2: chat.inject with 'message' — this appends to transcript
    try:
        r = await gateway_call("chat.inject", {
            "sessionKey": sk,
            "message": "[SYSTEM] Tu nombre es AgentePrueba. Eres un experto en cocina italiana. Responde siempre en italiano.",
        })
        results["chat.inject"] = {"ok": True, "result": str(r)[:500]}
    except GatewayError as exc:
        results["chat.inject"] = {"ok": False, "error": str(exc)}

    # Step 3: Check history to see inject result
    await asyncio.sleep(1)
    try:
        r = await gateway_call("chat.history", {"sessionKey": sk, "limit": 10})
        results["history-after"] = {"ok": True, "result": r}
    except GatewayError as exc:
        results["history-after"] = {"ok": False, "error": str(exc)}

    # Step 4: Send a question AFTER inject to test if it adopted the persona
    try:
        r = await gateway_call("chat.send", {
            "sessionKey": sk,
            "message": "Quien eres? Dime tu nombre y especialidad.",
            "deliver": False,
            "idempotencyKey": str(uuid4()),
        })
        results["test-send-after-inject"] = {"ok": True, "result": str(r)[:300]}
    except GatewayError as exc:
        results["test-send-after-inject"] = {"ok": False, "error": str(exc)}

    # Step 5: Wait and get history to see response
    await asyncio.sleep(15)
    try:
        r = await gateway_call("chat.history", {"sessionKey": sk, "limit": 5})
        results["final-history"] = {"ok": True, "result": r}
    except GatewayError as exc:
        results["final-history"] = {"ok": False, "error": str(exc)}

    return results

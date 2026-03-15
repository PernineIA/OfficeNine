"""Gateway configuration endpoints — manage gateway URL & token from the UI."""

from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, Depends
from sqlmodel import select
from sqlmodel.ext.asyncio.session import AsyncSession


from app.db.session import get_session
from app.models.gateway_config import GatewayConfig
from app.schemas.gateway_config import GatewayConfigRead, GatewayConfigUpdate

router = APIRouter(
    prefix="/gateway/config",
    tags=["gateway-config"],

)


def _to_read(cfg: GatewayConfig) -> GatewayConfigRead:
    return GatewayConfigRead(
        id=str(cfg.id),
        gateway_url=cfg.gateway_url,
        gateway_token_set=bool(cfg.gateway_token),
        is_active=cfg.is_active,
        created_at=cfg.created_at.isoformat(),
        updated_at=cfg.updated_at.isoformat(),
    )


async def _get_active_config(session: AsyncSession) -> GatewayConfig | None:
    stmt = select(GatewayConfig).where(GatewayConfig.is_active == True).limit(1)  # noqa: E712
    result = await session.exec(stmt)
    return result.first()


@router.get("", response_model=GatewayConfigRead | None)
async def get_config(session: AsyncSession = Depends(get_session)):
    """Return the active gateway configuration (token is masked)."""
    cfg = await _get_active_config(session)
    if not cfg:
        return None
    return _to_read(cfg)


@router.put("", response_model=GatewayConfigRead)
async def update_config(
    body: GatewayConfigUpdate,
    session: AsyncSession = Depends(get_session),
):
    """Create or update the gateway configuration."""
    cfg = await _get_active_config(session)
    if not cfg:
        cfg = GatewayConfig()
        session.add(cfg)

    if body.gateway_url is not None:
        cfg.gateway_url = body.gateway_url
    if body.gateway_token is not None:
        cfg.gateway_token = body.gateway_token
    cfg.updated_at = datetime.now(timezone.utc)

    await session.commit()
    await session.refresh(cfg)
    return _to_read(cfg)

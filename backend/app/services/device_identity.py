"""Device identity for OpenClaw Gateway authentication.

Generates an Ed25519 keypair on first use, persists it, and produces
the v3 device-auth signatures required by the gateway connect handshake.
"""

from __future__ import annotations

import base64
import hashlib
import time
from pathlib import Path

from cryptography.hazmat.primitives.asymmetric.ed25519 import (
    Ed25519PrivateKey,
)
from cryptography.hazmat.primitives.serialization import (
    Encoding,
    NoEncryption,
    PrivateFormat,
    PublicFormat,
)

_KEY_DIR = Path(__file__).resolve().parents[2] / ".device"
_PRIV_PATH = _KEY_DIR / "device.key"


def _load_or_create_keypair() -> Ed25519PrivateKey:
    """Return a persistent Ed25519 private key (creates on first call)."""
    if _PRIV_PATH.exists():
        raw = _PRIV_PATH.read_bytes()
        from cryptography.hazmat.primitives.serialization import load_pem_private_key

        key = load_pem_private_key(raw, password=None)
        if not isinstance(key, Ed25519PrivateKey):
            raise TypeError("Stored key is not Ed25519")
        return key

    _KEY_DIR.mkdir(parents=True, exist_ok=True)
    key = Ed25519PrivateKey.generate()
    _PRIV_PATH.write_bytes(
        key.private_bytes(Encoding.PEM, PrivateFormat.PKCS8, NoEncryption())
    )
    return key


def _public_key_bytes(key: Ed25519PrivateKey) -> bytes:
    return key.public_key().public_bytes(Encoding.Raw, PublicFormat.Raw)


def _device_id(pub_raw: bytes) -> str:
    """Device ID = SHA-256 fingerprint of the raw public key (hex)."""
    return hashlib.sha256(pub_raw).hexdigest()


def _base64url_encode(data: bytes) -> str:
    """base64url-encode without padding (matches OpenClaw convention)."""
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _normalize_metadata(value: str | None) -> str:
    """Match normalizeDeviceMetadataForAuth from OpenClaw (ASCII-lowercase, trim)."""
    if not value:
        return ""
    trimmed = value.strip()
    return trimmed.lower() if trimmed else ""


def build_v3_payload(
    *,
    device_id: str,
    client_id: str,
    client_mode: str,
    role: str,
    scopes: list[str],
    signed_at_ms: int,
    token: str,
    nonce: str,
    platform: str | None = None,
    device_family: str | None = None,
) -> str:
    return "|".join(
        [
            "v3",
            device_id,
            client_id,
            client_mode,
            role,
            ",".join(scopes),
            str(signed_at_ms),
            token,
            nonce,
            _normalize_metadata(platform),
            _normalize_metadata(device_family),
        ]
    )


class DeviceIdentity:
    """Encapsulates the device keypair and produces connect-ready dicts."""

    def __init__(self) -> None:
        self._key = _load_or_create_keypair()
        self._pub_raw = _public_key_bytes(self._key)
        self.device_id = _device_id(self._pub_raw)
        self.public_key_b64url = _base64url_encode(self._pub_raw)

    def sign_connect(
        self,
        *,
        nonce: str,
        client_id: str = "gateway-client",
        client_mode: str = "backend",
        role: str = "operator",
        scopes: list[str] | None = None,
        token: str = "",
        platform: str = "linux",
        device_family: str | None = None,
    ) -> dict:
        """Return the ``device`` dict for ``connect.params``."""
        if scopes is None:
            scopes = ["operator.read", "operator.write", "operator.admin"]

        signed_at_ms = int(time.time() * 1000)

        payload = build_v3_payload(
            device_id=self.device_id,
            client_id=client_id,
            client_mode=client_mode,
            role=role,
            scopes=scopes,
            signed_at_ms=signed_at_ms,
            token=token,
            nonce=nonce,
            platform=platform,
            device_family=device_family,
        )

        signature = self._key.sign(payload.encode())

        return {
            "id": self.device_id,
            "publicKey": self.public_key_b64url,
            "signature": _base64url_encode(signature),
            "signedAt": signed_at_ms,
            "nonce": nonce,
        }


# Module-level singleton (keypair loaded once per process).
device_identity = DeviceIdentity()

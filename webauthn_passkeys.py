"""Minimal stateless WebAuthn / Passkey verification helpers for OPS Intelligence."""

from __future__ import annotations

import base64
import hashlib
import struct
from datetime import datetime, timedelta
from typing import Any, Dict, Iterable, List, Optional, Tuple
from urllib.parse import urlparse

import jwt
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.asymmetric import ec, padding, rsa, utils


ALLOWED_RP_HOSTS = ("opsintelligence.org", "localhost", "127.0.0.1")


def b64url_encode(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")


def b64url_decode(val: str) -> bytes:
    s = str(val or "").strip()
    if not s:
        return b""
    pad = "=" * ((4 - (len(s) % 4)) % 4)
    return base64.urlsafe_b64decode(s + pad)


def resolve_rp_context(origin_header: Optional[str], fallback_origin: str) -> Tuple[str, str]:
    """Validate request Origin against allowed OPS frontend hosts and return (rp_id, origin)."""
    candidate = (origin_header or fallback_origin or "https://opsintelligence.org").strip().rstrip("/")
    parsed = urlparse(candidate)
    host = (parsed.hostname or "").lower()
    scheme = (parsed.scheme or "https").lower()
    if not host or (scheme != "https" and host not in ("localhost", "127.0.0.1")):
        parsed = urlparse(fallback_origin or "https://opsintelligence.org")
        host = (parsed.hostname or "opsintelligence.org").lower()
        scheme = (parsed.scheme or "https").lower()

    allowed = (
        host in ALLOWED_RP_HOSTS
        or host.endswith(".opsintelligence.org")
        or host.endswith(".netlify.app")
    )
    if not allowed:
        return "opsintelligence.org", "https://opsintelligence.org"

    origin_out = f"{scheme}://{host}" + (f":{parsed.port}" if parsed.port else "")
    rp_id = "opsintelligence.org" if (host == "opsintelligence.org" or host.endswith(".opsintelligence.org")) else host
    return rp_id, origin_out


def create_challenge_token(
    secret: str,
    action: str,
    challenge_b64: str,
    rp_id: str,
    origin: str,
    email: str = "",
) -> str:
    payload = {
        "purpose": f"webauthn_{action}",
        "challenge": challenge_b64,
        "rp_id": rp_id,
        "origin": origin,
        "sub": email.lower().strip(),
        "exp": datetime.utcnow() + timedelta(minutes=3),
    }
    return jwt.encode(payload, secret, algorithm="HS256")


def verify_challenge_token(secret: str, action: str, challenge_token: str) -> Dict[str, Any]:
    payload = jwt.decode(challenge_token, secret, algorithms=["HS256"])
    if payload.get("purpose") != f"webauthn_{action}":
        raise ValueError("Invalid WebAuthn challenge purpose.")
    if not payload.get("challenge") or not payload.get("rp_id") or not payload.get("origin"):
        raise ValueError("Malformed WebAuthn challenge token.")
    return payload


def _cbor_read(buf: bytes, idx: int) -> Tuple[Any, int]:
    if idx >= len(buf):
        raise ValueError("Unexpected end of CBOR data")
    initial = buf[idx]
    idx += 1
    major = initial >> 5
    addl = initial & 0x1F

    def _read_len(a: int, pos: int) -> Tuple[int, int]:
        if a < 24:
            return a, pos
        if a == 24:
            return buf[pos], pos + 1
        if a == 25:
            return struct.unpack("!H", buf[pos : pos + 2])[0], pos + 2
        if a == 26:
            return struct.unpack("!I", buf[pos : pos + 4])[0], pos + 4
        if a == 27:
            return struct.unpack("!Q", buf[pos : pos + 8])[0], pos + 8
        raise ValueError(f"Unsupported CBOR additional info: {a}")

    if major == 0:
        return _read_len(addl, idx)
    if major == 1:
        val, idx = _read_len(addl, idx)
        return -1 - val, idx
    if major == 2:
        ln, idx = _read_len(addl, idx)
        return buf[idx : idx + ln], idx + ln
    if major == 3:
        ln, idx = _read_len(addl, idx)
        return buf[idx : idx + ln].decode("utf-8"), idx + ln
    if major == 4:
        ln, idx = _read_len(addl, idx)
        arr = []
        for _ in range(ln):
            item, idx = _cbor_read(buf, idx)
            arr.append(item)
        return arr, idx
    if major == 5:
        ln, idx = _read_len(addl, idx)
        mp: Dict[Any, Any] = {}
        for _ in range(ln):
            k, idx = _cbor_read(buf, idx)
            v, idx = _cbor_read(buf, idx)
            mp[k] = v
        return mp, idx
    if major == 6:
        _, idx = _read_len(addl, idx)
        return _cbor_read(buf, idx)
    if major == 7:
        if addl == 20:
            return False, idx
        if addl == 21:
            return True, idx
        if addl in (22, 23):
            return None, idx
        raise ValueError(f"Unsupported CBOR simple value: {addl}")
    raise ValueError(f"Unsupported CBOR major type: {major}")


def decode_cbor(raw: bytes) -> Any:
    val, _ = _cbor_read(raw, 0)
    return val


def _verify_client_data(
    client_data_bytes: bytes,
    expected_type: str,
    expected_challenge: str,
    expected_origin: str,
) -> None:
    import json

    cd = json.loads(client_data_bytes.decode("utf-8"))
    if cd.get("type") != expected_type:
        raise ValueError("Invalid clientDataJSON type.")
    if cd.get("challenge") != expected_challenge:
        raise ValueError("WebAuthn challenge mismatch.")
    actual_origin = str(cd.get("origin") or "").rstrip("/")
    if actual_origin != expected_origin.rstrip("/"):
        raise ValueError(f"Origin mismatch: {actual_origin}")


def extract_credential_from_attestation(
    attestation_obj_b64: str,
    client_data_b64: str,
    expected_challenge: str,
    expected_origin: str,
    expected_rp_id: str,
) -> Dict[str, Any]:
    """Validate WebAuthn registration payload and extract credential ID + COSE public key."""
    client_data_bytes = b64url_decode(client_data_b64)
    _verify_client_data(client_data_bytes, "webauthn.create", expected_challenge, expected_origin)

    att = decode_cbor(b64url_decode(attestation_obj_b64))
    auth_data: bytes = att.get("authData") or b""
    if len(auth_data) < 55:
        raise ValueError("Attestation authData too short.")

    rp_hash = auth_data[:32]
    if rp_hash != hashlib.sha256(expected_rp_id.encode("utf-8")).digest():
        raise ValueError("rpIdHash mismatch.")

    flags = auth_data[32]
    if not (flags & 0x01):  # UP flag
        raise ValueError("User presence flag not set.")
    if not (flags & 0x40):  # AT flag (attested credential data present)
        raise ValueError("Attested credential data missing.")

    sign_count = struct.unpack("!I", auth_data[33:37])[0]
    cred_id_len = struct.unpack("!H", auth_data[53:55])[0]
    offset = 55
    cred_id = auth_data[offset : offset + cred_id_len]
    offset += cred_id_len
    cose_key = decode_cbor(auth_data[offset:])

    kty = cose_key.get(1)
    alg = cose_key.get(3)
    if kty == 2 and alg == -7:  # EC2 ES256 (P-256)
        x = cose_key.get(-2)
        y = cose_key.get(-3)
        if not isinstance(x, (bytes, bytearray)) or not isinstance(y, (bytes, bytearray)):
            raise ValueError("Invalid EC2 public key coordinates.")
        pub_meta = {
            "alg": -7,
            "kty": "EC2",
            "crv": "P-256",
            "x": b64url_encode(bytes(x)),
            "y": b64url_encode(bytes(y)),
        }
    elif kty == 3 and alg == -257:  # RSA RS256
        n = cose_key.get(-1)
        e = cose_key.get(-2)
        if not isinstance(n, (bytes, bytearray)) or not isinstance(e, (bytes, bytearray)):
            raise ValueError("Invalid RSA public key parameters.")
        pub_meta = {
            "alg": -257,
            "kty": "RSA",
            "n": b64url_encode(bytes(n)),
            "e": b64url_encode(bytes(e)),
        }
    else:
        raise ValueError(f"Unsupported Passkey algorithm (kty={kty}, alg={alg}).")

    return {
        "credential_id": b64url_encode(cred_id),
        "sign_count": sign_count,
        "public_key": pub_meta,
    }


def verify_assertion_signature(
    pub_meta: Dict[str, Any],
    prev_sign_count: int,
    auth_data_b64: str,
    client_data_b64: str,
    signature_b64: str,
    expected_challenge: str,
    expected_origin: str,
    expected_rp_id: str,
) -> int:
    """Verify WebAuthn assertion signature and return updated signCount."""
    client_data_bytes = b64url_decode(client_data_b64)
    _verify_client_data(client_data_bytes, "webauthn.get", expected_challenge, expected_origin)

    auth_data = b64url_decode(auth_data_b64)
    if len(auth_data) < 37:
        raise ValueError("Assertion authData too short.")
    if auth_data[:32] != hashlib.sha256(expected_rp_id.encode("utf-8")).digest():
        raise ValueError("rpIdHash mismatch.")
    if not (auth_data[32] & 0x01):
        raise ValueError("User presence check failed.")

    new_count = struct.unpack("!I", auth_data[33:37])[0]
    if prev_sign_count > 0 and new_count > 0 and new_count <= prev_sign_count:
        raise ValueError("Passkey sign counter did not advance.")

    signed_payload = auth_data + hashlib.sha256(client_data_bytes).digest()
    signature = b64url_decode(signature_b64)

    alg = int(pub_meta.get("alg") or -7)
    if alg == -7:
        x_int = int.from_bytes(b64url_decode(pub_meta["x"]), "big")
        y_int = int.from_bytes(b64url_decode(pub_meta["y"]), "big")
        pub = ec.EllipticCurvePublicNumbers(x_int, y_int, ec.SECP256R1()).public_key()
        try:
            pub.verify(signature, signed_payload, ec.ECDSA(hashes.SHA256()))
        except Exception as exc:
            # Handle raw 64-byte IEEE P1363 signature fallback if produced by legacy authenticators
            if len(signature) == 64:
                r_int = int.from_bytes(signature[:32], "big")
                s_int = int.from_bytes(signature[32:], "big")
                der_sig = utils.encode_dss_signature(r_int, s_int)
                pub.verify(der_sig, signed_payload, ec.ECDSA(hashes.SHA256()))
            else:
                raise exc
    elif alg == -257:
        n_int = int.from_bytes(b64url_decode(pub_meta["n"]), "big")
        e_int = int.from_bytes(b64url_decode(pub_meta["e"]), "big")
        pub = rsa.RSAPublicNumbers(e_int, n_int).public_key()
        pub.verify(signature, signed_payload, padding.PKCS1v15(), hashes.SHA256())
    else:
        raise ValueError("Unsupported stored Passkey algorithm.")

    return new_count

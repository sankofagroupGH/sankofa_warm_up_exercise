"""Origin and Fetch Metadata checks for browser state-changing requests."""

import ipaddress
from urllib.parse import urlsplit

from fastapi import HTTPException, Request, status

from app.config import get_settings


def _origin_tuple(value: str) -> tuple[str, str, int | None] | None:
    try:
        parsed = urlsplit(value)
        if (
            parsed.scheme.lower() not in {"http", "https"}
            or not parsed.hostname
            or parsed.username is not None
            or parsed.password is not None
            or parsed.path not in {"", "/"}
            or parsed.query
            or parsed.fragment
        ):
            return None
        return parsed.scheme.lower(), parsed.hostname.rstrip(".").lower(), parsed.port
    except ValueError:
        return None


def _is_loopback(hostname: str) -> bool:
    if hostname == "localhost" or hostname.endswith(".localhost"):
        return True
    try:
        return ipaddress.ip_address(hostname).is_loopback
    except ValueError:
        return False


def validate_browser_request(request: Request) -> None:
    """Reject cross-origin browser writes; absent metadata remains API-client compatible."""
    origin = request.headers.get("origin")
    fetch_site = request.headers.get("sec-fetch-site", "").strip().lower()
    if origin is None:
        # 'same-site' can still be a different (and possibly hostile) sibling origin.
        # API clients without browser metadata remain supported.
        if fetch_site in {"same-site", "cross-site", "none"}:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Request origin could not be verified")
        if fetch_site in {"same-origin", ""}:
            return
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Request origin could not be verified")

    normalized_origin = _origin_tuple(origin)
    if normalized_origin is None:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Request origin could not be verified")

    settings = get_settings()
    trusted = {
        parsed
        for configured in settings.cors_origins.split(",")
        if (parsed := _origin_tuple(configured.strip())) is not None
    }
    host = request.headers.get("host", "")
    same_origin = _origin_tuple(f"{'https' if settings.is_production else request.url.scheme}://{host}")
    origin_is_trusted = normalized_origin in trusted or normalized_origin == same_origin
    if not settings.is_production and same_origin is not None:
        origin_is_trusted = origin_is_trusted or (
            _is_loopback(normalized_origin[1]) and _is_loopback(same_origin[1])
        )
    if not origin_is_trusted or (fetch_site == "cross-site" and normalized_origin not in trusted):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Cross-origin request rejected")

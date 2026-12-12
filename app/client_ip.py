"""Resolve login client addresses without trusting arbitrary proxy headers."""

from ipaddress import ip_address

from fastapi import HTTPException, Request, status

from app.config import get_settings


def get_client_ip(request: Request) -> str:
    """Use Render's appended rightmost X-Forwarded-For value, or the socket locally.

    Render's public edge appends the visitor IP to X-Forwarded-For. The application
    deliberately validates and consumes that final address itself; Uvicorn is run
    with proxy-header processing disabled so a caller-supplied leading value cannot
    rewrite request.client.host.
    """
    settings = get_settings()
    if settings.client_ip_source == "render":
        forwarded_values = request.headers.getlist("x-forwarded-for")
        candidates = [part.strip() for value in forwarded_values for part in value.split(",")]
        value = candidates[-1] if candidates else ""
        try:
            if not value or "%" in value:
                raise ValueError
            return str(ip_address(value))
        except ValueError:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Unable to determine client address.",
            ) from None

    if request.client is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unable to determine client address.",
        )
    if not request.client.host:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unable to determine client address.",
        )
    # This value comes from the ASGI server's socket peer, not a request header.
    return request.client.host

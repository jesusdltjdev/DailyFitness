"""Request id and structured access log.

The log line holds the request id, method, route template (never the raw path, which carries
the profile id), status and duration. No query string, body, headers or client address.
"""

import json
import logging
import re
import time
import uuid
from collections.abc import Awaitable, Callable

from fastapi import Request
from starlette.responses import Response

from app.problems import REQUEST_ID_HEADER

access_logger = logging.getLogger("dailyfitness.access")
# Anything else is replaced: a client-chosen id must not inject into logs.
VALID_REQUEST_ID = re.compile(r"[A-Za-z0-9._-]{1,64}")


def configure_access_log() -> None:
    if not access_logger.handlers:
        handler = logging.StreamHandler()
        handler.setFormatter(logging.Formatter("%(message)s"))
        access_logger.addHandler(handler)
        access_logger.setLevel(logging.INFO)


def resolve_request_id(candidate: str | None) -> str:
    if candidate and VALID_REQUEST_ID.fullmatch(candidate):
        return candidate
    return str(uuid.uuid4())


def _route_template(request: Request) -> str:
    route = request.scope.get("route")
    return getattr(route, "path", "unmatched")


def _log(request: Request, status: int, started: float) -> None:
    access_logger.info(
        json.dumps(
            {
                "event": "request",
                "request_id": request.state.request_id,
                "method": request.method,
                "route": _route_template(request),
                "status": status,
                "duration_ms": round((time.perf_counter() - started) * 1000, 1),
            }
        )
    )


async def request_context(
    request: Request, call_next: Callable[[Request], Awaitable[Response]]
) -> Response:
    request.state.request_id = resolve_request_id(request.headers.get(REQUEST_ID_HEADER))
    started = time.perf_counter()
    try:
        response = await call_next(request)
    except Exception:
        _log(request, 500, started)
        raise
    response.headers[REQUEST_ID_HEADER] = request.state.request_id
    _log(request, response.status_code, started)
    return response

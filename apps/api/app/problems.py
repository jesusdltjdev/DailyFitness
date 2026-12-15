"""RFC 9457 problem details: one error shape for every 4xx/5xx (audit doc 12).

`detail` keeps the stable machine code the web already switches on (`DEMO_READ_ONLY`, ...).
Responses never echo request bodies, submitted values or stack traces.
"""

from http import HTTPStatus
from typing import Any

from fastapi import Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field
from starlette.exceptions import HTTPException as StarletteHTTPException

PROBLEM_MEDIA_TYPE = "application/problem+json"
REQUEST_ID_HEADER = "X-Request-ID"


class ProblemField(BaseModel):
    """Where a validation failed and which rule; never the submitted value."""

    loc: list[str | int] = Field(
        description="Path to the offending field.", examples=[["body", "days"]]
    )
    type: str = Field(description="Validation rule that failed.", examples=["literal_error"])


class Problem(BaseModel):
    model_config = ConfigDict(extra="forbid")

    type: str = Field(default="about:blank", description="Problem type URI.")
    title: str = Field(description="HTTP status phrase.", examples=["Not Found"])
    status: int = Field(description="HTTP status code.", examples=[404])
    detail: str = Field(
        description="Stable machine code or short message; never echoes request values.",
        examples=["DEMO_READ_ONLY"],
    )
    request_id: str | None = Field(
        default=None, description="Value of the X-Request-ID header.", examples=["3f2a9c1e5b7d"]
    )
    errors: list[ProblemField] | None = Field(
        default=None, description="Per-field validation failures (422 only)."
    )


# Declared on every router so the generated client has typed errors.
PROBLEM_STATUSES = (400, 403, 404, 409, 413, 422, 429, 500, 503)
PROBLEM_RESPONSES: dict[int | str, dict[str, Any]] = {
    status: {"model": Problem, "content": {PROBLEM_MEDIA_TYPE: {}}} for status in PROBLEM_STATUSES
}


def _title(status: int) -> str:
    try:
        return HTTPStatus(status).phrase
    except ValueError:
        return "Error"


def problem_response(
    request: Request,
    status: int,
    detail: str,
    *,
    errors: list[ProblemField] | None = None,
    headers: dict[str, str] | None = None,
) -> JSONResponse:
    problem = Problem(
        title=_title(status),
        status=status,
        detail=detail,
        request_id=getattr(request.state, "request_id", None),
        errors=errors,
    )
    return JSONResponse(
        problem.model_dump(exclude_none=True),
        status_code=status,
        media_type=PROBLEM_MEDIA_TYPE,
        headers=headers,
    )


def http_problem(request: Request, exc: Exception) -> JSONResponse:
    assert isinstance(exc, StarletteHTTPException)
    detail = exc.detail if isinstance(exc.detail, str) else _title(exc.status_code)
    return problem_response(request, exc.status_code, detail, headers=exc.headers)


def validation_problem(request: Request, exc: Exception) -> JSONResponse:
    assert isinstance(exc, RequestValidationError)
    errors = [ProblemField(loc=list(e["loc"]), type=e["type"]) for e in exc.errors()]
    return problem_response(request, 422, "VALIDATION_ERROR", errors=errors)


def unexpected_problem(request: Request, _: Exception) -> JSONResponse:
    return problem_response(request, 500, "INTERNAL_ERROR")

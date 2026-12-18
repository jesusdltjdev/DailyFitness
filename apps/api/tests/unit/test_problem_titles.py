"""Problem responses: the title of every status, including the ones HTTP does not name."""

import json

import pytest
from starlette.exceptions import HTTPException as StarletteHTTPException
from starlette.requests import Request

from app.problems import http_problem, problem_response


def request() -> Request:
    return Request({"type": "http", "method": "GET", "path": "/", "headers": []})


@pytest.mark.parametrize(
    ("status", "title"),
    [
        (404, "Not Found"),
        (503, "Service Unavailable"),
        # Case: a status without an HTTP phrase must not break the error handler.
        (599, "Error"),
    ],
)
def test_the_title_is_the_http_phrase_or_a_generic_one(status: int, title: str) -> None:
    body = json.loads(problem_response(request(), status, "ANY_CODE").body)

    assert (body["title"], body["status"], body["detail"]) == (title, status, "ANY_CODE")


def test_a_detail_that_is_not_a_code_never_reaches_the_client() -> None:
    error = StarletteHTTPException(404, detail={"secret": "internal state"})  # type: ignore[arg-type]

    response = http_problem(request(), error)

    assert json.loads(response.body)["detail"] == "Not Found"
    assert b"internal state" not in response.body

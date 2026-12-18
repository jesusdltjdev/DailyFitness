"""Client key of the live demo's per-IP budget (audits A-3 and A-7; invented addresses only)."""

import pytest
from starlette.requests import Request

from app.api.coach import client_ip

PEER = "198.51.100.9"


def request(headers: dict[str, str], peer: str = PEER) -> Request:
    raw = [(k.lower().encode(), v.encode()) for k, v in headers.items()]
    return Request({"type": "http", "headers": raw, "client": (peer, 50000)})


@pytest.mark.parametrize(
    ("headers", "expected"),
    [
        # Case | Input | Expected
        ({"x-real-ip": "203.0.113.7"}, "203.0.113.7"),
        ({"x-real-ip": " 203.0.113.7 "}, "203.0.113.7"),
        # One IPv6 /64 is one subscriber: rotating inside it must not buy more budget.
        ({"x-real-ip": "2001:db8:1:2:aaaa::1"}, "2001:db8:1:2::/64"),
        ({"x-real-ip": "2001:DB8:1:2:bbbb:cccc:dddd:9"}, "2001:db8:1:2::/64"),
        ({"x-real-ip": "2001:db8:1:3::1"}, "2001:db8:1:3::/64"),
        # An IPv4 client seen through IPv6 is that IPv4 client.
        ({"x-real-ip": "::ffff:203.0.113.7"}, "203.0.113.7"),
        ({"x-forwarded-for": "203.0.113.1, 10.0.0.1"}, "203.0.113.1"),
        # Anything that is not an address is not a new client: the socket peer is used.
        ({"x-real-ip": "not-an-ip"}, PEER),
        ({"x-real-ip": "203.0.113.999"}, PEER),
        ({"x-forwarded-for": "garbage, 203.0.113.1"}, PEER),
        ({}, PEER),
    ],
)
def test_the_budget_key_is_the_address_or_its_ipv6_prefix(
    headers: dict[str, str], expected: str
) -> None:
    assert client_ip(request(headers), trust_proxy=True) == expected


def test_an_ipv6_peer_is_grouped_too() -> None:
    assert client_ip(request({}, peer="2001:db8:9:9::5"), trust_proxy=True) == "2001:db8:9:9::/64"


def test_a_peer_that_is_not_an_address_is_kept_as_is() -> None:
    peer_only = request({"x-real-ip": "junk"}, peer="testclient")
    assert client_ip(peer_only, trust_proxy=True) == "testclient"


@pytest.mark.parametrize(
    "headers",
    [{"x-real-ip": "203.0.113.7"}, {"x-forwarded-for": "203.0.113.1, 10.0.0.1"}],
)
def test_proxy_headers_are_ignored_unless_trusted(headers: dict[str, str]) -> None:
    """Audit A-7: off Vercel any caller can write these headers and pick its own budget."""
    assert client_ip(request(headers), trust_proxy=False) == PEER

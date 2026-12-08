"""CDN caching of Demo reads, so repeated visits do not wake the database (audit doc 12).

Only a successful GET of the profile list or of a Demo profile is cacheable, and only while
the personal profile is off, when RLS shows Demo rows alone. Everything else is `no-store`.
"""

import re

# Five minutes in the CDN (Demo data only changes on a reseed); browsers always ask again.
DEMO_CACHE_CONTROL = "public, max-age=0, s-maxage=300"
NO_STORE = "no-store"
DEMO_READ_PATH = re.compile(r"/api/v1/users(/demo-[a-z0-9-]+/.+)?")


def cache_control(*, method: str, path: str, status: int, personal_profile_enabled: bool) -> str:
    cacheable = (
        method == "GET"
        and status == 200
        and not personal_profile_enabled
        and DEMO_READ_PATH.fullmatch(path) is not None
    )
    return DEMO_CACHE_CONTROL if cacheable else NO_STORE

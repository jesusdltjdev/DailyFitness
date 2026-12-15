"""RF-03: on-demand sync of the owner's Garmin data. Mounted only for the local profile."""

from datetime import date
from typing import Annotated

import httpx
from fastapi import APIRouter, Depends, HTTPException

from app.api.users import AppSettings, Pool
from app.garmin.client import GarminClient, GarminError
from app.schemas.garmin import GarminSyncRequest, GarminSyncResult
from app.services.garmin_sync import fetch_snapshot, store_snapshot

router = APIRouter(prefix="/api/v1/garmin", tags=["garmin"])


def get_transport() -> httpx.BaseTransport | None:
    """Real network by default; tests override it."""
    return None


Transport = Annotated[httpx.BaseTransport | None, Depends(get_transport)]


@router.post(
    "/sync",
    operation_id="syncGarmin",
    responses={
        404: {"description": "Personal profile missing"},
        502: {"description": "Garmin request failed"},
        503: {"description": "Garmin token or database not configured"},
    },
)
def sync(
    body: GarminSyncRequest, pool: Pool, settings: AppSettings, transport: Transport
) -> GarminSyncResult:
    """Trigger a sync of the athlete's linked watch data. Returns 502 if the provider fails."""
    api_key = settings.garmin_personal_api_token.get_secret_value()
    if not api_key:
        raise HTTPException(503, "GARMIN_NOT_CONFIGURED")
    try:
        with GarminClient(api_key, settings.garmin_personal_api_base_url, transport) as client:
            snapshot = fetch_snapshot(client, body.days, date.today())
    except GarminError as error:
        raise HTTPException(502, error.detail) from None
    result = store_snapshot(pool, snapshot)
    if result is None:
        raise HTTPException(404, "PROFILE_NOT_FOUND")
    return result

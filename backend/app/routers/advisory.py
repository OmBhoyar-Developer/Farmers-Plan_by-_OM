from fastapi import APIRouter, Request

from app.services.agronomy_engine import build_advisories

router = APIRouter(prefix="/api/advisory", tags=["advisory"])


@router.get("")
async def advisories(request: Request):
    poller = request.app.state.poller
    profile = request.app.state.crop_profile
    forecast = (
        await request.app.state.weather.forecast(profile["latitude"], profile["longitude"])
        if profile is not None
        else {"available": False, "hourly": [], "message": "Farm coordinates are not configured"}
    )
    health = poller.snapshot.get("health", {})
    irrigation = poller.snapshot.get("irrigation") if health.get("esp32", {}).get("state") == "ONLINE" else None
    storage = poller.snapshot.get("storage") if health.get("esp8266", {}).get("state") == "ONLINE" else None
    return {
        "advisories": build_advisories(irrigation, storage, forecast),
        "forecast": forecast,
    }

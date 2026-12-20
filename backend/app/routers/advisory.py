from fastapi import APIRouter, Request

from app.services.agronomy_engine import build_advisories

router = APIRouter(prefix="/api/advisory", tags=["advisory"])


@router.get("")
async def advisories(request: Request):
    poller = request.app.state.poller
    profile = request.app.state.crop_profile
    forecast = await request.app.state.weather.forecast(profile["latitude"], profile["longitude"])
    return {
        "advisories": build_advisories(poller.snapshot.get("irrigation"), poller.snapshot.get("storage"), forecast),
        "forecast": forecast,
    }

import asyncio
import logging
from contextlib import asynccontextmanager
from typing import Any

import httpx
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.database import Database
from app.routers import advisory, control, reports, telemetry
from app.services.firebase_poller import FirebasePoller
from app.services.weather_service import WeatherService

logging.basicConfig(level=logging.INFO)
logging.getLogger("httpx").setLevel(logging.WARNING)
settings = get_settings()


class WebSocketHub:
    def __init__(self) -> None:
        self.clients: set[WebSocket] = set()

    async def connect(self, websocket: WebSocket) -> None:
        await websocket.accept()
        self.clients.add(websocket)

    def disconnect(self, websocket: WebSocket) -> None:
        self.clients.discard(websocket)

    async def broadcast(self, data: dict[str, Any]) -> None:
        for client in tuple(self.clients):
            try:
                await client.send_json(data)
            except WebSocketDisconnect:
                self.disconnect(client)


@asynccontextmanager
async def lifespan(app: FastAPI):
    database = Database(settings.database_path)
    await database.connect()
    hub = WebSocketHub()
    app.state.settings = settings
    app.state.database = database
    app.state.hub = hub
    app.state.weather = WeatherService()
    app.state.crop_profile = {
        "soil_on_pct": 35, "soil_off_pct": 55, "crop_name": "Soybean",
        "bin_height_cm": 95, "bin_area_cm2": 2500, "latitude": 0.0, "longitude": 0.0,
    }
    poller = FirebasePoller(settings, database, hub.broadcast)
    app.state.poller = poller
    try:
        from app.schemas import CropProfile

        stored_profile = await poller.read("farm_config/crop_profile.json")
        if isinstance(stored_profile, dict):
            app.state.crop_profile = CropProfile.model_validate(stored_profile).model_dump()
    except (httpx.HTTPError, ValueError) as exc:
        logging.info("No valid Firebase crop profile loaded; using editable defaults: %s", exc)
    worker = asyncio.create_task(poller.run(), name="firebase-poller")
    try:
        yield
    finally:
        worker.cancel()
        try:
            await worker
        except asyncio.CancelledError:
            pass
        await database.close()


app = FastAPI(title="AgroPulse API", version="1.0.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware, allow_origins=settings.cors_origin_list, allow_credentials=True,
    allow_methods=["*"], allow_headers=["*"],
)
app.include_router(telemetry.router)
app.include_router(control.router)
app.include_router(advisory.router)
app.include_router(reports.router)


@app.get("/api/health")
async def health() -> dict[str, str]:
    return {"status": "ok"}


@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket) -> None:
    await app.state.hub.connect(websocket)
    try:
        await websocket.send_json({"type": "snapshot", "data": app.state.poller.snapshot})
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        app.state.hub.disconnect(websocket)

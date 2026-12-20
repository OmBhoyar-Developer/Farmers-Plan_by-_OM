from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, Field

NodeState = Literal["ONLINE", "DEGRADED", "OFFLINE"]
Severity = Literal["INFO", "ACTION", "WARNING", "CRITICAL"]


class NodeHealth(BaseModel):
    state: NodeState
    last_seen: datetime | None = None
    uptime_sec: int | None = None
    message: str


class LiveSnapshot(BaseModel):
    irrigation: dict[str, Any] | None = None
    storage: dict[str, Any] | None = None
    rfid_logs: list[dict[str, Any]] = Field(default_factory=list)
    health: dict[str, NodeHealth]
    received_at: datetime


class PumpCommand(BaseModel):
    mode: Literal["AUTO", "MANUAL"]
    pump_on: bool


class TamperResetCommand(BaseModel):
    reset_tamper: bool = True


class CropProfile(BaseModel):
    soil_on_pct: float = Field(ge=0, le=100)
    soil_off_pct: float = Field(ge=0, le=100)
    crop_name: str = Field(min_length=1, max_length=80)
    bin_height_cm: float = Field(gt=0)
    bin_area_cm2: float = Field(gt=0)
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)


class Advisory(BaseModel):
    severity: Severity
    title: str
    message: str
    source: str


class Forecast(BaseModel):
    available: bool
    hourly: list[dict[str, Any]] = Field(default_factory=list)
    message: str | None = None


class TelemetryPoint(BaseModel):
    recorded_at: datetime
    values: dict[str, Any]

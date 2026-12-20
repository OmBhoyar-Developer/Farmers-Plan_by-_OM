import json
from datetime import datetime, timedelta, timezone
from typing import Any

from fastapi import APIRouter, Query, Request

router = APIRouter(prefix="/api/telemetry", tags=["telemetry"])
RANGES = {"1h": timedelta(hours=1), "24h": timedelta(hours=24), "7d": timedelta(days=7), "30d": timedelta(days=30)}


@router.get("/live")
async def live(request: Request) -> dict[str, Any]:
    return request.app.state.poller.snapshot


@router.get("/health")
async def health(request: Request) -> dict[str, Any]:
    return request.app.state.poller.snapshot.get("health", {})


@router.get("/history/{node}")
async def history(request: Request, node: str, range: str = Query("24h")) -> list[dict[str, Any]]:
    if node not in ("irrigation", "storage"):
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail="Unknown telemetry node")
    duration = RANGES.get(range)
    if not duration:
        from fastapi import HTTPException
        raise HTTPException(status_code=422, detail="Range must be 1h, 24h, 7d, or 30d")
    table = "irrigation_history" if node == "irrigation" else "storage_history"
    since = (datetime.now(timezone.utc) - duration).isoformat()
    rows = await request.app.state.database.fetch_all(
        f"SELECT recorded_at,payload FROM {table} WHERE recorded_at >= ? ORDER BY recorded_at",
        (since,),
    )
    return [{"recorded_at": row["recorded_at"], "values": json.loads(row["payload"])} for row in rows]


@router.get("/pump-runs")
async def pump_runs(request: Request) -> dict[str, Any]:
    db = request.app.state.database
    today = datetime.now(timezone.utc).date().isoformat()
    rows = await db.fetch_all("SELECT * FROM pump_runs WHERE started_at >= ? ORDER BY started_at DESC", (today,))
    runtime_sec = sum(
        row["duration_seconds"] if row["duration_seconds"] is not None
        else max(0, (datetime.now(timezone.utc) - datetime.fromisoformat(row["started_at"])).total_seconds())
        for row in rows
    )
    flow = request.app.state.settings.pump_flow_lpm
    return {"runs": [dict(row) for row in rows], "runtime_minutes": runtime_sec / 60, "estimated_water_l": runtime_sec / 60 * flow}

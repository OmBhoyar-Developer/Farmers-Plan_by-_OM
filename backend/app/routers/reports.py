from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Query, Request
from fastapi.responses import StreamingResponse

from app.services.export_service import history_csv

router = APIRouter(prefix="/api/reports", tags=["reports"])


@router.get("/history.csv")
async def export_history(
    request: Request, node: str = Query("irrigation"), range: str = Query("24h")
) -> StreamingResponse:
    from fastapi import HTTPException

    spans = {"1h": timedelta(hours=1), "24h": timedelta(hours=24), "7d": timedelta(days=7), "30d": timedelta(days=30)}
    if node not in ("irrigation", "storage") or range not in spans:
        raise HTTPException(status_code=422, detail="Invalid node or range")
    since = (datetime.now(timezone.utc) - spans[range]).isoformat()
    text = await history_csv(request.app.state.database, node, since)
    return StreamingResponse(iter([text]), media_type="text/csv",
                             headers={"Content-Disposition": f'attachment; filename="{node}-{range}.csv"'})


@router.get("/rfid.csv")
async def export_rfid(request: Request) -> StreamingResponse:
    import csv
    import io

    rows = await request.app.state.database.fetch_all(
        "SELECT firebase_key,recorded_at,payload FROM rfid_cache ORDER BY recorded_at DESC"
    )
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["firebase_key", "recorded_at", "uid", "label", "role", "result", "fill_pct", "estimated_volume_l", "uptime_sec"])
    for row in rows:
        import json

        payload = json.loads(row["payload"])
        writer.writerow([
            row["firebase_key"], row["recorded_at"], payload.get("uid", ""), payload.get("label", ""),
            payload.get("role", ""), payload.get("result", ""), payload.get("fill_pct", ""),
            payload.get("estimated_volume_l", ""), payload.get("uptime_sec", ""),
        ])
    return StreamingResponse(
        iter([output.getvalue()]), media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="agropulse-rfid-audit.csv"'},
    )


@router.get("/daily")
async def daily_summary(request: Request):
    today = datetime.now(timezone.utc).date().isoformat()
    db = request.app.state.database
    irrigation = await db.fetch_all(
        "SELECT payload FROM irrigation_history WHERE recorded_at >= ?", (today,)
    )
    storage = await db.fetch_all("SELECT payload FROM storage_history WHERE recorded_at >= ?", (today,))
    pump = await request.app.state.database.fetch_all(
        "SELECT started_at,ended_at,duration_seconds FROM pump_runs WHERE started_at >= ?", (today,)
    )
    duration = sum(
        row["duration_seconds"] if row["duration_seconds"] is not None
        else max(0, (datetime.now(timezone.utc) - datetime.fromisoformat(row["started_at"])).total_seconds())
        for row in pump
    )
    return {
        "date": today, "irrigation_readings": len(irrigation), "storage_readings": len(storage),
        "pump_runs": len(pump), "pump_runtime_minutes": duration / 60,
        "estimated_water_l": duration / 60 * request.app.state.settings.pump_flow_lpm,
    }

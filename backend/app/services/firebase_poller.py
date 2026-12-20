import asyncio
import json
import logging
import sqlite3
from datetime import datetime, timezone
from typing import Any

import httpx

from app.config import Settings
from app.database import Database

logger = logging.getLogger(__name__)


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class FirebasePoller:
    def __init__(self, settings: Settings, database: Database, broadcast) -> None:
        self.settings = settings
        self.database = database
        self.broadcast = broadcast
        self.snapshot: dict[str, Any] = {
            "irrigation": None,
            "storage": None,
            "rfid_logs": [],
            "health": {
                "esp32": {"state": "DEGRADED", "last_seen": None, "uptime_sec": None, "message": "Waiting for first reading"},
                "esp8266": {"state": "DEGRADED", "last_seen": None, "uptime_sec": None, "message": "Waiting for first reading"},
            },
            "received_at": utc_now().isoformat(),
        }
        self.trackers: dict[str, dict[str, Any]] = {
            "esp32": {"path": "irrigation", "uptime": None, "changed": None, "last_state": None},
            "esp8266": {"path": "storage", "uptime": None, "changed": None, "last_state": None},
        }
        self.last_saved = 0.0
        self.last_pump: bool | None = None
        self.last_gas: bool | None = None
        self.last_tamper: bool | None = None

    def _url(self, path: str) -> str:
        base = str(self.settings.firebase_database_url).rstrip("/")
        return f"{base}/{path.lstrip('/')}"

    def _auth_params(self) -> dict[str, str]:
        return {"auth": self.settings.firebase_auth_token} if self.settings.firebase_auth_token else {}

    async def _get(self, client: httpx.AsyncClient, path: str) -> Any:
        response = await client.get(self._url(path), params=self._auth_params())
        response.raise_for_status()
        return response.json()

    async def read(self, path: str) -> Any:
        async with httpx.AsyncClient(timeout=8) as client:
            return await self._get(client, path)

    def _health(self, key: str, reading: Any, now: datetime) -> dict[str, Any]:
        tracker = self.trackers[key]
        uptime = reading.get("uptime_sec") if isinstance(reading, dict) else None
        if not isinstance(uptime, (int, float)):
            return {"state": "OFFLINE", "last_seen": tracker["changed"].isoformat() if tracker["changed"] else None,
                    "uptime_sec": None, "message": "No valid uptime reading"}
        if tracker["uptime"] is None or uptime != tracker["uptime"]:
            tracker["uptime"] = uptime
            tracker["changed"] = now
        elapsed = (now - tracker["changed"]).total_seconds()
        if elapsed >= self.settings.node_stale_seconds:
            state, message = "OFFLINE", "Node uptime has not advanced; check power and Wi-Fi"
        elif elapsed >= self.settings.poll_interval_seconds * 3:
            state, message = "DEGRADED", "Node is responding but uptime has stopped advancing"
        else:
            state, message = "ONLINE", "Node is reporting live readings"
        return {"state": state, "last_seen": tracker["changed"].isoformat(), "uptime_sec": int(uptime), "message": message}

    async def _persist(self, now: datetime, immediate: bool) -> None:
        import time

        if not immediate and time.monotonic() - self.last_saved < self.settings.history_interval_seconds:
            return
        irrigation, storage = self.snapshot.get("irrigation"), self.snapshot.get("storage")
        stamp = now.isoformat()
        async with self.database.transaction() as connection:
            if isinstance(irrigation, dict):
                await connection.execute(
                    "INSERT INTO irrigation_history(recorded_at,payload) VALUES(?,?)",
                    (stamp, json.dumps(irrigation)),
                )
            if isinstance(storage, dict):
                await connection.execute(
                    "INSERT INTO storage_history(recorded_at,payload) VALUES(?,?)",
                    (stamp, json.dumps(storage)),
                )
            pump_on = bool((irrigation or {}).get("pump_on"))
            if pump_on != self.last_pump:
                if pump_on:
                    await connection.execute("INSERT INTO pump_runs(started_at) VALUES(?)", (stamp,))
                else:
                    cursor = await connection.execute(
                        "SELECT id,started_at FROM pump_runs WHERE ended_at IS NULL ORDER BY id DESC LIMIT 1"
                    )
                    open_run = await cursor.fetchone()
                    if open_run:
                        duration = max(0.0, (now - datetime.fromisoformat(open_run["started_at"])).total_seconds())
                        await connection.execute(
                            "UPDATE pump_runs SET ended_at=?,duration_seconds=? WHERE id=?",
                            (stamp, duration, open_run["id"]),
                        )
            gas = bool((irrigation or {}).get("gas_alert"))
            tamper = bool((storage or {}).get("tamper_alert"))
            for category, active, previous, severity, message in (
                ("gas", gas, self.last_gas, "CRITICAL", "Gas safety alert state changed"),
                ("tamper", tamper, self.last_tamper, "CRITICAL", "Storage tamper alert state changed"),
            ):
                if active != previous:
                    await connection.execute(
                        "INSERT INTO alerts(recorded_at,severity,category,message,active) VALUES(?,?,?,?,?)",
                        (stamp, severity, category, message, int(active)),
                    )
            for entry in self.snapshot.get("rfid_logs", []):
                key = entry.get("key")
                if key:
                    await connection.execute(
                        """INSERT INTO rfid_cache(firebase_key,recorded_at,payload) VALUES(?,?,?)
                           ON CONFLICT(firebase_key) DO UPDATE SET recorded_at=excluded.recorded_at,
                           payload=excluded.payload""",
                        (key, stamp, json.dumps({k: v for k, v in entry.items() if k != "key"})),
                    )
        self.last_pump, self.last_gas, self.last_tamper = pump_on, gas, tamper
        self.last_saved = time.monotonic()

    async def run(self) -> None:
        async with httpx.AsyncClient(timeout=6) as client:
            while True:
                now = utc_now()
                try:
                    irrigation, storage, logs = await asyncio.gather(
                        self._get(client, "irrigation_weather/live.json"),
                        self._get(client, "storage_monitor/live.json"),
                        self._get(client, "storage_monitor/rfid_logs.json"),
                    )
                    self.snapshot.update({
                        "irrigation": irrigation if isinstance(irrigation, dict) else None,
                        "storage": storage if isinstance(storage, dict) else None,
                        "rfid_logs": [
                            {"key": key, **value} for key, value in sorted((logs or {}).items(), reverse=True)
                            if isinstance(value, dict)
                        ] if isinstance(logs, dict) else [],
                        "health": {
                            "esp32": self._health("esp32", irrigation, now),
                            "esp8266": self._health("esp8266", storage, now),
                        },
                        "received_at": now.isoformat(),
                    })
                    transition = False
                    for key in ("esp32", "esp8266"):
                        state = self.snapshot["health"][key]["state"]
                        if self.trackers[key]["last_state"] != state:
                            transition = self.trackers[key]["last_state"] is not None
                            self.trackers[key]["last_state"] = state
                    pump = bool((irrigation or {}).get("pump_on"))
                    gas = bool((irrigation or {}).get("gas_alert"))
                    tamper = bool((storage or {}).get("tamper_alert"))
                    state_change = transition or any(
                        old is not None and old != current
                        for old, current in ((self.last_pump, pump), (self.last_gas, gas), (self.last_tamper, tamper))
                    )
                    await self._persist(now, state_change)
                    await self.broadcast({"type": "snapshot", "data": self.snapshot})
                except (httpx.HTTPError, ValueError, TypeError, sqlite3.Error) as exc:
                    logger.warning("Firebase poll failed: %s", exc)
                    for state in self.trackers.values():
                        changed = state["changed"]
                        if changed and (now - changed).total_seconds() >= self.settings.node_stale_seconds:
                            node_key = "esp32" if state["path"] == "irrigation" else "esp8266"
                            self.snapshot["health"][node_key].update(
                                state="OFFLINE", message="Firebase unavailable and node data is stale"
                            )
                    self.snapshot["received_at"] = now.isoformat()
                    await self.broadcast({"type": "snapshot", "data": self.snapshot})
                await asyncio.sleep(self.settings.poll_interval_seconds)

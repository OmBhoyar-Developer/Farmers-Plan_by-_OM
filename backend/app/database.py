from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any

import aiosqlite


class Database:
    def __init__(self, path: str) -> None:
        self.path = path
        self.connection: aiosqlite.Connection | None = None

    async def connect(self) -> None:
        Path(self.path).parent.mkdir(parents=True, exist_ok=True)
        self.connection = await aiosqlite.connect(self.path)
        self.connection.row_factory = aiosqlite.Row
        await self.connection.execute("PRAGMA journal_mode=WAL")
        await self.connection.executescript(
            """
            CREATE TABLE IF NOT EXISTS irrigation_history (
                id INTEGER PRIMARY KEY, recorded_at TEXT NOT NULL, payload TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS storage_history (
                id INTEGER PRIMARY KEY, recorded_at TEXT NOT NULL, payload TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS alerts (
                id INTEGER PRIMARY KEY, recorded_at TEXT NOT NULL, severity TEXT NOT NULL,
                category TEXT NOT NULL, message TEXT NOT NULL, active INTEGER NOT NULL
            );
            CREATE TABLE IF NOT EXISTS pump_runs (
                id INTEGER PRIMARY KEY, started_at TEXT NOT NULL, ended_at TEXT,
                duration_seconds REAL
            );
            CREATE TABLE IF NOT EXISTS rfid_cache (
                firebase_key TEXT PRIMARY KEY, recorded_at TEXT NOT NULL, payload TEXT NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_irr_history_time ON irrigation_history(recorded_at);
            CREATE INDEX IF NOT EXISTS idx_storage_history_time ON storage_history(recorded_at);
            """
        )
        await self.connection.commit()

    async def close(self) -> None:
        if self.connection:
            await self.connection.close()
            self.connection = None

    async def execute(self, query: str, values: tuple[Any, ...] = ()) -> None:
        if not self.connection:
            raise RuntimeError("Database is not connected")
        await self.connection.execute(query, values)
        await self.connection.commit()

    async def fetch_all(self, query: str, values: tuple[Any, ...] = ()) -> list[aiosqlite.Row]:
        if not self.connection:
            raise RuntimeError("Database is not connected")
        cursor = await self.connection.execute(query, values)
        return await cursor.fetchall()

    @asynccontextmanager
    async def transaction(self):
        if not self.connection:
            raise RuntimeError("Database is not connected")
        await self.connection.execute("BEGIN")
        try:
            yield self.connection
            await self.connection.commit()
        except Exception:
            await self.connection.rollback()
            raise

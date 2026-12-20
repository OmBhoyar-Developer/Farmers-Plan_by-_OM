import csv
import io
import json
from typing import Any

from app.database import Database


async def history_csv(database: Database, node: str, since: str) -> str:
    table = "irrigation_history" if node == "irrigation" else "storage_history"
    rows = await database.fetch_all(
        f"SELECT recorded_at,payload FROM {table} WHERE recorded_at >= ? ORDER BY recorded_at",
        (since,),
    )
    output = io.StringIO()
    writer = csv.writer(output)
    parsed = [(row["recorded_at"], json.loads(row["payload"])) for row in rows]
    fields = sorted({key for _, payload in parsed for key in payload})
    writer.writerow(["recorded_at", *fields])
    for stamp, payload in parsed:
        writer.writerow([stamp, *(payload.get(key, "") for key in fields)])
    return output.getvalue()

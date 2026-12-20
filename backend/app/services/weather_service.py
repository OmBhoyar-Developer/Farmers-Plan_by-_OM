from datetime import datetime, timedelta, timezone
from typing import Any

import httpx


class WeatherService:
    def __init__(self) -> None:
        self._cached_at: datetime | None = None
        self._cached_data: dict[str, Any] | None = None

    async def forecast(self, latitude: float, longitude: float) -> dict[str, Any]:
        now = datetime.now(timezone.utc)
        if self._cached_at and self._cached_data and now - self._cached_at < timedelta(minutes=30):
            if self._cached_data.get("coordinates") == [latitude, longitude]:
                return self._cached_data
        try:
            async with httpx.AsyncClient(timeout=8) as client:
                response = await client.get(
                    "https://api.open-meteo.com/v1/forecast",
                    params={
                        "latitude": latitude,
                        "longitude": longitude,
                        "hourly": "precipitation_probability,precipitation,temperature_2m",
                        "forecast_days": 2,
                        "timezone": "auto",
                    },
                )
                response.raise_for_status()
                body = response.json()
                if not isinstance(body, dict):
                    raise ValueError("Weather service returned an invalid response")
            hourly = body.get("hourly", {})
            if not isinstance(hourly, dict):
                raise ValueError("Weather service returned invalid hourly data")
            times = hourly.get("time", [])
            probabilities = hourly.get("precipitation_probability") or []
            precipitation = hourly.get("precipitation") or []
            temperatures = hourly.get("temperature_2m") or []
            if not all(isinstance(items, list) for items in (times, probabilities, precipitation, temperatures)):
                raise ValueError("Weather service returned invalid hourly series")
            forecast = [
                {
                    "time": times[i],
                    "precipitation_probability": probabilities[i] if i < len(probabilities) else None,
                    "precipitation_mm": precipitation[i] if i < len(precipitation) else None,
                    "temperature_c": temperatures[i] if i < len(temperatures) else None,
                }
                for i in range(min(len(times), 48))
            ]
            self._cached_data = {"available": True, "coordinates": [latitude, longitude], "hourly": forecast}
            self._cached_at = now
            return self._cached_data
        except (httpx.HTTPError, ValueError, KeyError) as exc:
            return {"available": False, "hourly": [], "message": f"Weather forecast unavailable: {exc}"}

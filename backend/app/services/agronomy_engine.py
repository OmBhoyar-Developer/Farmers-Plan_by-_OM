from typing import Any


def build_advisories(
    irrigation: dict[str, Any] | None,
    storage: dict[str, Any] | None,
    forecast: dict[str, Any] | None,
) -> list[dict[str, str]]:
    advisories: list[dict[str, str]] = []
    irr = irrigation or {}
    stor = storage or {}

    upcoming = (forecast or {}).get("hourly", [])[:12]
    rain_chance = max(
        (float(item["precipitation_probability"]) for item in upcoming
         if isinstance(item.get("precipitation_probability"), (int, float))),
        default=None,
    )
    if rain_chance is not None and rain_chance >= 60:
        advisories.append({
            "severity": "ACTION",
            "title": "Consider skipping irrigation",
            "message": f"Rain probability reaches {rain_chance:.0f}% in the next 12 hours. Check the field before running the pump.",
            "source": "Open-Meteo",
        })
    elif not (forecast or {}).get("available", False):
        advisories.append({
            "severity": "INFO", "title": "Forecast unavailable",
            "message": "Rain-skip guidance is unavailable; use local conditions before irrigating.",
            "source": "Weather service",
        })

    vpd = irr.get("vpd_kpa")
    if isinstance(vpd, (float, int)):
        if vpd < 0.4:
            severity, msg = "WARNING", "Low VPD: humid conditions can increase fungal risk and reduce transpiration."
        elif vpd > 1.6:
            severity, msg = "ACTION", "High VPD: crops may lose water quickly. Check soil moisture and irrigate if needed."
        else:
            severity, msg = "INFO", "VPD is in the typical optimal band (0.4–1.6 kPa)."
        advisories.append({"severity": severity, "title": "Crop water stress", "message": msg, "source": "VPD sensor"})
    heat = irr.get("heat_index_c")
    if isinstance(heat, (float, int)) and heat >= 40:
        advisories.append({
            "severity": "WARNING", "title": "High heat index",
            "message": f"Heat index is {heat:.1f}°C. Avoid strenuous field work during peak heat and check crop water status.",
            "source": "Weather node",
        })

    if irr.get("gas_alert"):
        advisories.append({
            "severity": "CRITICAL", "title": "Air / gas safety alert",
            "message": "Gas alert is active. Keep people away, ventilate only if safe, and investigate the source; do not rely on this sensor as a life-safety device.",
            "source": "ESP32 gas sensors",
        })
    nh3, co2 = irr.get("nh3_ppm"), irr.get("co2_eq_ppm")
    if (isinstance(nh3, (int, float)) and nh3 >= 25) or (isinstance(co2, (int, float)) and co2 >= 1500):
        advisories.append({
            "severity": "WARNING", "title": "Possible spoilage or fumes",
            "message": "Elevated NH3/CO2 may indicate fermentation, spoilage, or fumes. Check ventilation and inspect stored produce safely.",
            "source": "ESP32 gas sensors",
        })
    if isinstance(stor.get("fill_pct"), (int, float)) and stor["fill_pct"] <= 20:
        advisories.append({
            "severity": "ACTION", "title": "Storage stock is low",
            "message": f"Storage is at {stor['fill_pct']:.1f}% capacity. Plan replenishment or review inventory.",
            "source": "ESP8266 storage node",
        })
    if stor.get("tamper_alert"):
        advisories.append({
            "severity": "CRITICAL", "title": "Storage tamper alert",
            "message": "An unauthorized stock-level change was detected. Review the RFID audit log and inspect the store.",
            "source": "ESP8266 storage node",
        })
    if not advisories:
        advisories.append({
            "severity": "INFO", "title": "No immediate action",
            "message": "No actionable agronomic alerts are present in the latest available readings.",
            "source": "KisanPlan",
        })
    return advisories

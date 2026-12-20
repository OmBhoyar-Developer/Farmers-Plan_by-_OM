# AgroPulse — Smart Agricultural Field & Storage Platform

AgroPulse is a farmer-first dashboard for live irrigation/weather and storage telemetry. The FastAPI backend reads the ESP32 and ESP8266 nodes directly from Firebase RTDB, stores readings and pump/access history in SQLite, and streams snapshots to the React dashboard over WebSockets. The app does not generate substitute sensor readings: unavailable Firebase fields remain empty.

## Requirements

- Python 3.11 or newer
- Node.js 20 or newer and npm
- Network access from the backend to Firebase RTDB and (optionally) Open-Meteo

## Configure and run the backend

```sh
cd backend
python3 -m venv .venv
source .venv/bin/activate          # Windows PowerShell: .venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
cp .env.example .env               # Windows: Copy-Item .env.example .env
uvicorn app.main:app --reload --port 8000
```

Set `FIREBASE_DATABASE_URL` and, when RTDB rules require it, `FIREBASE_AUTH_TOKEN` in `backend/.env`. The configured default database is `https://farmer-assist-asymptote-default-rtdb.firebaseio.com`. Keep credentials on the backend; do not put Firebase secrets in frontend environment variables. SQLite is written to `backend/data/agropulse.db` by default. `PUMP_FLOW_LPM` sets the flow estimate used for daily water accounting.

The backend exposes `/api/health`, `/api/telemetry/live`, `/api/telemetry/history/{irrigation|storage}?range=1h|24h|7d|30d`, `/api/advisory`, `/api/reports/daily`, CSV downloads, and `/ws`. Live health uses advancing node uptime; an unchanged uptime is marked offline after the configured 20-second watchdog period. Missing/invalid Firebase responses are logged and surfaced as degraded/offline states, without stopping the API.

## Configure and run the frontend

```sh
cd frontend
npm install
npm run dev
```

Open the Vite URL (normally `http://localhost:5173`). Vite proxies `/api` and `/ws` to `http://localhost:8000`. For a production deployment, serve the built `frontend/dist` behind a reverse proxy that also routes `/api` and `/ws` to FastAPI:

```sh
npm run build
```

Configure `CORS_ORIGINS` for the deployed UI origin. Do not expose a credential-bearing Firebase RTDB or unauthenticated control API to the public internet. Restrict RTDB security rules, use HTTPS, and place the backend behind your farm network/VPN and an authentication-capable reverse proxy before internet deployment. Hardware safety interlocks must remain in the firmware; a browser command is not an emergency-stop safety system.

## Live RTDB paths

- Read: `/irrigation_weather/live.json`, `/storage_monitor/live.json`, and `/storage_monitor/rfid_logs.json`
- Write: `/irrigation_weather/commands.json`, `/storage_monitor/commands.json`, and `/farm_config/crop_profile.json`

The ESP32 and ESP8266 firmware must actively poll/consume their respective `commands` objects. Firebase writes alone do not actuate hardware. Crop settings and farm coordinates are written to `farm_config/crop_profile.json`; enter the actual farm GPS coordinates in Settings for a relevant Open-Meteo forecast. Forecast requests are cached for 30 minutes.

### Optional ESP32 command polling (Arduino)

This example checks the RTDB command document and updates a local desired state. Keep relay interlocks and rain/soil safety policy in the firmware. Adapt `firebaseUrl`, credentials, and pin definitions to your firmware and RTDB security rules. The backend sets `pump_on: false` for AUTO mode; automatic control remains the ESP32 firmware's responsibility.

```cpp
#include <HTTPClient.h>
#include <ArduinoJson.h>
const char* commandUrl = "https://YOUR_DB.firebaseio.com/irrigation_weather/commands.json";
const int PUMP_PIN = 5;
String appliedAt = "";
void pollFarmCommand() {
  HTTPClient http;
  http.begin(commandUrl);
  int code = http.GET();
  if (code == HTTP_CODE_OK) {
    JsonDocument doc;
    if (deserializeJson(doc, http.getString()) == DeserializationError::Ok) {
      String updated = doc["updated_at"] | "";
      String mode = doc["mode"] | "AUTO";
      bool requested = doc["pump_on"] | false;
      if (updated.length() && updated != appliedAt) {
        if (mode == "MANUAL") digitalWrite(PUMP_PIN, requested ? HIGH : LOW);
        appliedAt = updated;
      }
    }
  }
  http.end();
}
```

## Farmer-facing features

- EN / हिंदी / मराठी navigation and common field controls, plus high-contrast light/dark themes
- Live status for each hardware node, gas/tamper/rain banners, detailed ESP32 and ESP8266 readings
- Rain confirmation for a manual pump start, crop threshold presets, and editable farm coordinates
- 48-hour weather forecast and VPD/heat/gas/storage advisories when relevant readings are available
- SQLite history, pump runtime and estimated water use, searchable RFID audit entries, and CSV downloads
- Collapsible raw Firebase live-node parameter inspector

Weather forecasts depend on network availability and farmer-entered coordinates. RTDB hardware logs use Firebase push keys; the original key is retained in the audit database. Storage and safety estimates are advisory and must not replace calibrated instruments or safe operating procedures.

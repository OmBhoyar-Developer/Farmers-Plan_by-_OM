# KisanPlan | Smart Agriculture Management Platform

KisanPlan is a read-only farm telemetry dashboard. Its React frontend receives irrigation, storage, and RFID data through a FastAPI backend connected to Firebase Realtime Database. The backend stores telemetry history in SQLite and streams live snapshots over WebSockets. Missing or invalid readings are shown as unavailable; they are not replaced with sample values.

## Requirements

- Python 3.11 or newer
- Node.js 20 or newer and npm
- Network access from the backend to Firebase RTDB and, optionally, Open-Meteo

## Run the backend

```sh
cd backend
python3 -m venv .venv
source .venv/bin/activate          # Windows PowerShell: .venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
cp .env.example .env               # Windows: Copy-Item .env.example .env
uvicorn app.main:app --reload --port 8000
```

Set `FIREBASE_DATABASE_URL` and, when RTDB rules require it, `FIREBASE_AUTH_TOKEN` in `backend/.env`. The default database is `https://farmer-assist-asymptote-default-rtdb.firebaseio.com`. Keep Firebase credentials on the backend; do not put them in frontend environment variables. SQLite telemetry is written to `backend/data/agropulse.db` by default. `PUMP_FLOW_LPM` sets the estimated flow used for pump water accounting.

The API exposes `/api/health`, `/api/telemetry/live`, `/api/telemetry/history/{irrigation|storage}?range=1h|24h|7d|30d`, `/api/advisory`, `/api/reports/daily`, CSV downloads, and `/ws`. Live health uses advancing device uptime; unchanged uptime is marked offline after the configured watchdog period.

## Run the frontend

```sh
cd frontend
npm install
npm run dev
```

Open the Vite URL (normally `http://localhost:5173`). Vite proxies `/api` and `/ws` to `http://localhost:8000`. For production, build with `npm run build` and serve `frontend/dist` behind a reverse proxy that routes `/api` and `/ws` to FastAPI. Configure `CORS_ORIGINS` for the deployed UI origin and use HTTPS.

## Data sources and safety

The backend reads `/irrigation_weather/live.json`, `/storage_monitor/live.json`, `/storage_monitor/rfid_logs.json`, and `/farm_config/crop_profile.json`. Device configuration and crop profile are read-only in KisanPlan; it does not send pump or device commands. Forecasts require configured farm coordinates and external network access. MQ gas-sensor values are raw, uncalibrated indications and are not presented as calibrated ppm measurements.

The app currently has no user authentication or authorization. Do not expose it publicly until access controls are configured. Farm planning and inventory entries are saved only in the current browser and are not synchronized to Firebase or the server. No live news provider is configured; the news page links to official resources without inventing headlines. A separate demo page contains clearly labeled sample metrics that never replace telemetry or affect devices. See [the implementation audit](./docs/KISANPLAN_IMPLEMENTATION_AUDIT.md) for the current feature status.

## Current farmer-facing features

- Marathi-default interface with Marathi, Hindi, and English language switching
- Fixed dark agricultural theme; no theme selector or global search
- Live device health, irrigation and storage readings, and RFID audit entries
- Offline- and sensor-error-aware readings and alerts
- Weather forecast and agronomy advisories when valid readings and farm coordinates are available
- SQLite telemetry history, pump runtime accounting, analytics, and CSV downloads
- Browser-local farm task planning and inventory records
- Official agricultural resource links and an isolated, explicitly labeled demo workspace
- Read-only Firebase crop profile and raw telemetry inspection

Weather forecasts depend on network availability and configured farm coordinates. Storage and safety estimates are advisory and must not replace calibrated instruments or safe operating procedures.

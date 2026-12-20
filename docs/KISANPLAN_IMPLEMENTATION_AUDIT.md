# KisanPlan implementation audit

## Implemented

- Firebase Realtime Database remains the live source for irrigation, storage, RFID, and crop-profile data.
- The dashboard is read-only: it does not issue pump/device commands or write to Firebase.
- Device health gates sensor values and critical/rain alerts; offline, invalid, and sensor-error readings are shown as unavailable.
- Marathi-default interface supports Marathi, Hindi, and English. The visual theme is fixed; global search and theme controls are absent.
- Telemetry history and pump accounting use backend SQLite. Analytics and CSV exports are available.
- Forecast and agronomy advisories are conditional on configured farm coordinates and usable readings.
- MQ gas sensor values are identified as raw, uncalibrated indications.
- Farm tasks and inventory entries can be added, completed, and removed in browser-local storage; they are not sent to Firebase or the server.
- A separate demo page contains sample-only metrics and does not replace live telemetry or affect devices.
- The news page links to official agriculture, weather, and PM-KISAN resources without presenting fabricated headlines.

## Not yet implemented

- Server-synchronized farm/field planning, crop-management workflows, and shared inventory records
- A current agricultural news feed (no provider or API credentials are configured)
- User authentication and authorization for multi-user or public deployment

Browser-local planning and inventory records are limited to the browser profile where they were created. They are not backed up or shared. These features must not be represented as Firebase-backed or live until their data sources, persistence, and access controls are implemented. The current backend provides no authenticated write API for farm-management records.

## Operational constraints

- Live telemetry depends on Firebase connectivity and advancing device uptime.
- Forecasts require configured farm coordinates and network access to the weather provider.
- A missing crop profile is reported as unavailable; no default crop is invented.
- The application is not safe for public deployment until authentication and authorization are added.

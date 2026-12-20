import { useMemo, useState } from "react";
import type { ChangeEvent } from "react";
import { rfidCsvUrl } from "../api/client";
import type { Advisory, CropProfile, HistoryPoint, LiveNode, NodeState, Snapshot } from "../api/types";
import { advisoryCopy, type Language, type TranslationKey } from "../i18n/translations";

type T = (key: TranslationKey) => string;
const number = (value: unknown, digits = 1): string =>
  typeof value === "number" && Number.isFinite(value) ? value.toFixed(digits) : "—";
const text = (value: unknown): string => value === undefined || value === null || value === "" ? "—" : String(value);

export function SensorCard({ label, value, unit, hint, tone = "" }: { label: string; value: unknown; unit?: string; hint?: string; tone?: string }) {
  return <article className={`sensor-card ${tone}`}>
    <span className="sensor-label">{label}</span>
    <strong className="sensor-value">{text(value)}<small>{unit ? ` ${unit}` : ""}</small></strong>
    {hint && <span className="sensor-hint">{hint}</span>}
  </article>;
}

export function AlertBanner({ snapshot, t }: { snapshot: Snapshot | null; t: T }) {
  const alerts: Array<{ tone: string; title: string; message: string }> = [];
  const irrigationOnline = snapshot?.health.esp32?.state === "ONLINE";
  const storageOnline = snapshot?.health.esp8266?.state === "ONLINE";
  if (snapshot && !irrigationOnline) alerts.push({ tone: "warning", title: t("nodeIrrigation"), message: t("sensorOffline") });
  if (snapshot && !storageOnline) alerts.push({ tone: "warning", title: t("nodeStorage"), message: t("sensorOffline") });
  if (irrigationOnline && snapshot?.irrigation?.gas_alert) alerts.push({ tone: "critical", title: t("safety"), message: t("gasActive") });
  if (storageOnline && snapshot?.storage?.tamper_alert) alerts.push({ tone: "critical", title: t("tamperTitle"), message: t("tamperMessage") });
  if (irrigationOnline && snapshot?.irrigation?.is_raining) alerts.push({ tone: "warning", title: t("rainTitle"), message: t("rainMessage") });
  if (!alerts.length) return null;
  return <div className="alert-stack" aria-live="assertive">{alerts.map((alert) =>
    <div key={alert.title} className={`alert-banner ${alert.tone}`}><span className="alert-icon">!</span><div><b>{alert.title}</b><p>{alert.message}</p></div></div>)}</div>;
}

export function PumpControlCard({ snapshot, t }: { snapshot: Snapshot | null; t: T }) {
  const irr = snapshot?.irrigation;
  const nodeOnline = snapshot?.health.esp32?.state === "ONLINE";
  const pumpOn = nodeOnline && irr?.pump_on === true;
  const pumpKnown = nodeOnline && typeof irr?.pump_on === "boolean";
  return <section className="panel pump-panel">
    <div className="panel-heading"><div><p className="eyebrow">{t("pump")}</p><h2>{!pumpKnown ? t("sensorOffline") : pumpOn ? t("pumpRunning") : t("pumpStopped")}</h2></div>
      <span className={`status-chip ${pumpOn ? "is-good" : ""}`}>{pumpKnown ? text(irr?.pump_state ?? (pumpOn ? "ON" : "OFF")) : t("dataUnavailable")}</span>
    </div>
    <div className="mode-row"><span>{t("mode")}</span><span className="status-chip">{nodeOnline ? text(irr?.control_mode) : t("dataUnavailable")}</span></div>
    <p className="muted small">{t("pumpReadOnly")}</p>
  </section>;
}

export function SiloGauge({ storage, nodeState, t }: { storage: LiveNode | null | undefined; nodeState: NodeState | undefined; t: T }) {
  const sensorError = typeof storage?.stock_status === "string" && /sensor error|calibration required/i.test(storage.stock_status);
  const sensorAvailable = nodeState === "ONLINE" && !sensorError;
  const rawFill = sensorAvailable && typeof storage?.fill_pct === "number" && Number.isFinite(storage.fill_pct) ? storage.fill_pct : null;
  const fill = rawFill === null ? 0 : Math.max(0, Math.min(100, rawFill));
  const readout = rawFill === null
    ? t(sensorError ? "sensorError" : nodeState === "ONLINE" ? "dataUnavailable" : "sensorOffline")
    : `${number(rawFill)}%`;
  return <section className="panel silo-panel">
    <div className="panel-heading"><div><p className="eyebrow">{t("silo")}</p><h2>{sensorAvailable ? text(storage?.stock_status) : readout}</h2></div><span className="status-chip">{rawFill === null ? t("dataUnavailable") : `${number(rawFill)}%`}</span></div>
    <div className="silo-details">
      <div className="silo-tank" role="img" aria-label={`${t("storageFill")} ${rawFill === null ? t("dataUnavailable") : `${number(rawFill)} percent`}`}>
        <div className="silo-fill" style={{ height: `${fill}%` }} />
        <strong>{rawFill === null ? "—" : `${number(rawFill)}%`}</strong>
      </div>
      <div className="metric-list">
        <SensorCard label={t("volume")} value={sensorAvailable ? number(storage?.estimated_volume_l) : "—"} unit="L" />
        <SensorCard label={t("height")} value={sensorAvailable ? number(storage?.stock_height_cm) : "—"} unit="cm" />
        <SensorCard label={t("space")} value={sensorAvailable ? number(storage?.available_space_cm) : "—"} unit="cm" />
        <SensorCard label={t("security")} value={sensorAvailable ? text(storage?.security_status) : t("dataUnavailable")} tone={sensorAvailable && storage?.tamper_alert ? "critical-text" : ""} />
      </div>
    </div>
  </section>;
}

export function AdvisoryPanel({ advisories, language, t }: { advisories: Advisory[]; language: Language; t: T }) {
  return <section className="panel"><div className="panel-heading"><div><p className="eyebrow">{t("advice")}</p><h2>{t("fieldActions")}</h2></div></div>
    {advisories.length ? <div className="advice-list">{advisories.map((item, index) => {
      const localized = advisoryCopy(language, item.title, item.message);
      return <article className={`advice-card severity-${item.severity.toLowerCase()}`} key={`${item.title}-${index}`}>
        <span className="severity-tag">{item.severity}</span><h3>{localized.title}</h3><p>{localized.message}</p><small>{t("source")}: {item.source}</small>
      </article>;
    })}</div> : <p className="muted">{t("noData")}</p>}
  </section>;
}

export function RfidLogTable({ snapshot, t }: { snapshot: Snapshot | null; t: T }) {
  const [query, setQuery] = useState("");
  const logs = snapshot?.rfid_logs ?? [];
  const filtered = useMemo(() => logs.filter((row) =>
    [row.uid, row.label, row.role, row.result, row.key].some((value) => String(value ?? "").toLowerCase().includes(query.toLowerCase()))), [logs, query]);
  return <section className="panel">
    <div className="panel-heading table-heading"><div><p className="eyebrow">{t("rfid")}</p><h2>{filtered.length} {t("records")}</h2></div>
      <a className="button" href={rfidCsvUrl}>{t("exportCsv")}</a>
    </div>
    <input className="search-input" value={query} onChange={(event: ChangeEvent<HTMLInputElement>) => setQuery(event.target.value)} placeholder={t("search")} aria-label={t("search")} />
    <div className="table-scroll"><table><thead><tr><th>{t("uid")}</th><th>{t("tag")}</th><th>{t("role")}</th><th>{t("result")}</th><th>{t("fill")}</th><th>{t("uptime")}</th></tr></thead>
      <tbody>{filtered.map((row) => <tr key={row.key}><td className="mono">{text(row.uid)}</td><td>{text(row.label)}</td><td>{text(row.role)}</td>
        <td><span className={`status-chip ${row.result === "GRANTED" ? "is-good" : row.result === "DENIED" ? "is-danger" : ""}`}>{text(row.result)}</span></td>
        <td>{number(row.fill_pct)}%</td><td>{text(row.uptime_sec)} s</td></tr>)}
      {!filtered.length && <tr><td colSpan={6} className="empty-row">{t("noData")}</td></tr>}</tbody>
    </table></div>
  </section>;
}

export function RawInspector({ snapshot, t }: { snapshot: Snapshot | null; t: T }) {
  const [open, setOpen] = useState(false);
  return <section className="panel raw-panel"><button className="raw-toggle" onClick={() => setOpen(!open)} aria-expanded={open}>
    <span>{t("raw")}</span><span>{open ? "−" : "+"}</span></button>
    {open && <div className="raw-grid"><div><h3>{t("databasePathIrrigation")} <code>/irrigation_weather/live</code></h3><pre>{JSON.stringify(snapshot?.irrigation ?? {}, null, 2)}</pre></div>
      <div><h3>{t("databasePathStorage")} <code>/storage_monitor/live</code></h3><pre>{JSON.stringify(snapshot?.storage ?? {}, null, 2)}</pre></div></div>}
  </section>;
}

export function TrendCharts({ points, keys, t }: { points: HistoryPoint[]; keys: string[]; t: T }) {
  if (!points.length) return <div className="chart-empty">{t("historyEmpty")}</div>;
  return <div className="trend-list">{keys.map((key) => {
    const values = points.map((point) => point.values[key]).filter((v): v is number => typeof v === "number");
    const max = Math.max(...values, 1);
    const min = Math.min(...values, 0);
    const path = values.map((value, index) => {
      const x = values.length < 2 ? 0 : (index / (values.length - 1)) * 100;
      const y = 44 - ((value - min) / Math.max(1, max - min)) * 38;
      return `${index ? "L" : "M"} ${x.toFixed(1)} ${y.toFixed(1)}`;
    }).join(" ");
    const metricLabels: Partial<Record<string, TranslationKey>> = {
      soil_moisture_pct: "soil", temperature_c: "temperature", humidity_pct: "humidity", fill_pct: "storageFill",
      stock_height_cm: "height", estimated_volume_l: "volume",
    };
    const metricKey = metricLabels[key];
    const metricName = metricKey ? t(metricKey) : key.replaceAll("_", " ");
    return <article className="trend-card" key={key}><div><b>{metricName}</b><strong>{number(values.at(-1))}</strong></div>
      <svg viewBox="0 0 100 48" preserveAspectRatio="none" role="img" aria-label={`${metricName} trend`}><path d={path} /></svg>
    </article>;
  })}</div>;
}

export function SettingsPanel({ profile, language, setLanguage, t }: {
  profile: CropProfile; language: Language; setLanguage: (value: Language) => void;
  t: T;
}) {
  return <section className="panel settings-form">
    <div className="panel-heading"><div><p className="eyebrow">{t("farmConfig")}</p><h2>{profile.crop_name}</h2></div><span className="status-chip">{t("profileReadOnlyBadge")}</span></div>
    <p className="muted">{t("profileReadOnly")}</p>
    <div className="form-grid profile-readout">
    <div><span>{t("soilOnThreshold")}</span><b>{profile.soil_on_pct}%</b></div>
    <div><span>{t("soilOffThreshold")}</span><b>{profile.soil_off_pct}%</b></div>
    <div><span>{t("binHeight")}</span><b>{profile.bin_height_cm} cm</b></div>
    <div><span>{t("binArea")}</span><b>{profile.bin_area_cm2} cm²</b></div>
    <div><span>{t("latitude")}</span><b>{profile.latitude}</b></div>
    <div><span>{t("longitude")}</span><b>{profile.longitude}</b></div>
    </div>
    <hr />
    <div className="preference-row"><label>{t("language")}<select value={language} onChange={(event) => setLanguage(event.target.value as Language)}>
      <option value="mr">{t("marathi")}</option><option value="hi">{t("hindi")}</option><option value="en">{t("english")}</option></select></label></div>
  </section>;
}

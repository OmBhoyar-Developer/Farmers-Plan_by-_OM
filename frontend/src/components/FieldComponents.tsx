import { useMemo, useState } from "react";
import type { ChangeEvent } from "react";
import { rfidCsvUrl } from "../api/client";
import type { Advisory, CropProfile, HistoryPoint, LiveNode, Snapshot } from "../api/types";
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
  if (snapshot?.irrigation?.gas_alert) alerts.push({ tone: "critical", title: t("safety"), message: t("gasActive") });
  if (snapshot?.storage?.tamper_alert) alerts.push({ tone: "critical", title: t("tamperTitle"), message: t("tamperMessage") });
  if (snapshot?.irrigation?.is_raining) alerts.push({ tone: "warning", title: t("rainTitle"), message: t("rainMessage") });
  if (!alerts.length) return null;
  return <div className="alert-stack" aria-live="assertive">{alerts.map((alert) =>
    <div key={alert.title} className={`alert-banner ${alert.tone}`}><span className="alert-icon">!</span><div><b>{alert.title}</b><p>{alert.message}</p></div></div>)}</div>;
}

export function PumpControlCard({ snapshot, t }: { snapshot: Snapshot | null; t: T }) {
  const irr = snapshot?.irrigation;
  const pumpOn = Boolean(irr?.pump_on);
  return <section className="panel pump-panel">
    <div className="panel-heading"><div><p className="eyebrow">{t("pump")}</p><h2>{pumpOn ? t("pumpRunning") : t("pumpStopped")}</h2></div>
      <span className={`status-chip ${pumpOn ? "is-good" : ""}`}>{text(irr?.pump_state ?? (pumpOn ? "ON" : "OFF"))}</span>
    </div>
    <div className="mode-row"><span>{t("mode")}</span><span className="status-chip">{text(irr?.control_mode)}</span></div>
    <p className="muted small">Read-only monitor. Pump control is disabled; AgroPulse does not send commands or write to Firebase.</p>
  </section>;
}

export function SiloGauge({ storage, t }: { storage: LiveNode | null | undefined; t: T }) {
  const fill = typeof storage?.fill_pct === "number" ? Math.max(0, Math.min(100, storage.fill_pct)) : 0;
  return <section className="panel silo-panel">
    <div className="panel-heading"><div><p className="eyebrow">{t("silo")}</p><h2>{text(storage?.stock_status)}</h2></div><span className="status-chip">{number(storage?.fill_pct)}%</span></div>
    <div className="silo-details">
      <div className="silo-tank" role="img" aria-label={`Storage fill ${number(storage?.fill_pct)} percent`}>
        <div className="silo-fill" style={{ height: `${fill}%` }} />
        <strong>{number(storage?.fill_pct)}%</strong>
      </div>
      <div className="metric-list">
        <SensorCard label={t("volume")} value={number(storage?.estimated_volume_l)} unit="L" />
        <SensorCard label={t("height")} value={number(storage?.stock_height_cm)} unit="cm" />
        <SensorCard label={t("space")} value={number(storage?.available_space_cm)} unit="cm" />
        <SensorCard label={t("security")} value={text(storage?.security_status)} tone={storage?.tamper_alert ? "critical-text" : ""} />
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
    <div className="panel-heading table-heading"><div><p className="eyebrow">{t("rfid")}</p><h2>{filtered.length} records</h2></div>
      <a className="button" href={rfidCsvUrl}>Export CSV</a>
    </div>
    <input className="search-input" value={query} onChange={(event: ChangeEvent<HTMLInputElement>) => setQuery(event.target.value)} placeholder={t("search")} aria-label={t("search")} />
    <div className="table-scroll"><table><thead><tr><th>UID</th><th>Tag</th><th>Role</th><th>Result</th><th>Fill</th><th>Uptime</th></tr></thead>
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
    {open && <div className="raw-grid"><div><h3>/irrigation_weather/live</h3><pre>{JSON.stringify(snapshot?.irrigation ?? {}, null, 2)}</pre></div>
      <div><h3>/storage_monitor/live</h3><pre>{JSON.stringify(snapshot?.storage ?? {}, null, 2)}</pre></div></div>}
  </section>;
}

export function TrendCharts({ points, keys }: { points: HistoryPoint[]; keys: string[] }) {
  if (!points.length) return <div className="chart-empty">History will appear after the backend records live readings.</div>;
  return <div className="trend-list">{keys.map((key) => {
    const values = points.map((point) => point.values[key]).filter((v): v is number => typeof v === "number");
    const max = Math.max(...values, 1);
    const min = Math.min(...values, 0);
    const path = values.map((value, index) => {
      const x = values.length < 2 ? 0 : (index / (values.length - 1)) * 100;
      const y = 44 - ((value - min) / Math.max(1, max - min)) * 38;
      return `${index ? "L" : "M"} ${x.toFixed(1)} ${y.toFixed(1)}`;
    }).join(" ");
    return <article className="trend-card" key={key}><div><b>{key.replaceAll("_", " ")}</b><strong>{number(values.at(-1))}</strong></div>
      <svg viewBox="0 0 100 48" preserveAspectRatio="none" role="img" aria-label={`${key} trend`}><path d={path} /></svg>
    </article>;
  })}</div>;
}

export function SettingsPanel({ profile, language, setLanguage, dark, setDark, t }: {
  profile: CropProfile; language: Language; setLanguage: (value: Language) => void;
  dark: boolean; setDark: (value: boolean) => void; t: T;
}) {
  return <section className="panel settings-form">
    <div className="panel-heading"><div><p className="eyebrow">{t("farmConfig")}</p><h2>{profile.crop_name}</h2></div><span className="status-chip">READ ONLY</span></div>
    <p className="muted">Farm profile is displayed from the live database configuration. This dashboard does not update Firebase.</p>
    <div className="form-grid profile-readout">
      <div><span>Soil ON threshold</span><b>{profile.soil_on_pct}%</b></div>
      <div><span>Soil OFF threshold</span><b>{profile.soil_off_pct}%</b></div>
      <div><span>Bin height</span><b>{profile.bin_height_cm} cm</b></div>
      <div><span>Bin area</span><b>{profile.bin_area_cm2} cm²</b></div>
      <div><span>Latitude</span><b>{profile.latitude}</b></div>
      <div><span>Longitude</span><b>{profile.longitude}</b></div>
    </div>
    <hr />
    <div className="preference-row"><label>{t("language")}<select value={language} onChange={(event) => setLanguage(event.target.value as Language)}>
      <option value="en">English</option><option value="hi">हिंदी</option><option value="mr">मराठी</option></select></label>
      <label className="toggle-label"><input type="checkbox" checked={dark} onChange={(event) => setDark(event.target.checked)} />{t("theme")}</label></div>
  </section>;
}

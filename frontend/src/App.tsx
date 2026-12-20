import { useCallback, useEffect, useMemo, useState } from "react";
import { api, historyCsvUrl } from "./api/client";
import { useLive } from "./api/useLive";
import type { Advisory, CropProfile, HistoryPoint, RangeKey } from "./api/types";
import {
  AdvisoryPanel, AlertBanner, PumpControlCard, RawInspector, RfidLogTable, SensorCard,
  SettingsPanel, SiloGauge, TrendCharts,
} from "./components/FieldComponents";
import { translate, type Language, type TranslationKey } from "./i18n/translations";

type Page = "dashboard" | "irrigation" | "storage" | "analytics" | "settings";
const pages: Page[] = ["dashboard", "irrigation", "storage", "analytics", "settings"];
const initialProfile: CropProfile = {
  crop_name: "Soybean", soil_on_pct: 35, soil_off_pct: 55, bin_height_cm: 95,
  bin_area_cm2: 2500, latitude: 19.076, longitude: 72.8777,
};
const asNumber = (value: unknown, digits = 1): string =>
  typeof value === "number" && Number.isFinite(value) ? value.toFixed(digits) : "—";

export default function App() {
  const { snapshot, connection } = useLive();
  const [page, setPage] = useState<Page>("dashboard");
  const [language, setLanguage] = useState<Language>(() => (localStorage.getItem("agropulse-language") as Language) || "en");
  const [dark, setDark] = useState(() => localStorage.getItem("agropulse-theme") === "dark");
  const [profile, setProfile] = useState<CropProfile>(initialProfile);
  const [advisories, setAdvisories] = useState<Advisory[]>([]);
  const [forecast, setForecast] = useState<{ available: boolean; hourly: Array<{ time: string; precipitation_probability: number | null; temperature_c: number | null }>; message?: string }>({ available: false, hourly: [] });
  const [history, setHistory] = useState<HistoryPoint[]>([]);
  const [range, setRange] = useState<RangeKey>("24h");
  const [historyNode, setHistoryNode] = useState<"irrigation" | "storage">("irrigation");
  const [pumpStats, setPumpStats] = useState({ runtime_minutes: 0, estimated_water_l: 0 });
  const [lastUpdated, setLastUpdated] = useState("");
  const t = useCallback((key: TranslationKey) => translate(language, key), [language]);
  const irr = snapshot?.irrigation;
  const stor = snapshot?.storage;
  const navLabel = useMemo(() => (name: Page) => t(name), [t]);

  useEffect(() => {
    localStorage.setItem("agropulse-language", language);
    localStorage.setItem("agropulse-theme", dark ? "dark" : "light");
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  }, [dark, language]);

  useEffect(() => {
    let active = true;
    void api.profile().then((value) => { if (active) setProfile(value); }).catch(() => undefined);
    const loadAdvice = async () => {
      try {
        const result = await api.advisories();
        if (active) { setAdvisories(result.advisories); setForecast(result.forecast); }
      } catch {
        if (active) setAdvisories([]);
      }
    };
    void loadAdvice();
    const timer = window.setInterval(() => void loadAdvice(), 30 * 60 * 1000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);

  useEffect(() => {
    if (snapshot?.received_at) setLastUpdated(new Date(snapshot.received_at).toLocaleTimeString());
  }, [snapshot?.received_at]);

  useEffect(() => {
    if (page !== "analytics") return;
    let active = true;
    void api.history(historyNode, range).then((points) => { if (active) setHistory(points); }).catch(() => { if (active) setHistory([]); });
    return () => { active = false; };
  }, [historyNode, page, range, snapshot?.received_at]);

  useEffect(() => {
    let active = true;
    const load = () => void api.pumpRuns().then((stats) => { if (active) setPumpStats(stats); }).catch(() => undefined);
    load();
    const timer = window.setInterval(load, 30_000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);

  const statusText = connection === "LIVE" ? t("live") : connection === "OFFLINE" ? t("offline") : t("reconnecting");
  const onlineCount = Object.values(snapshot?.health ?? {}).filter((node) => node.state === "ONLINE").length;
  const allKeys = historyNode === "irrigation"
    ? ["soil_moisture_pct", "temperature_c", "humidity_pct", "vpd_kpa", "aqi"]
    : ["fill_pct", "stock_height_cm", "estimated_volume_l"];

  const analytics = <section className="panel analytics-panel">
    <div className="panel-heading"><div><p className="eyebrow">{t("analytics")}</p><h2>Historical field readings</h2></div>
      <a className="button export-button" href={historyCsvUrl(historyNode, range)}>{t("export")}</a></div>
    <div className="filters-row"><label>{t("range")}<select value={range} onChange={(event) => setRange(event.target.value as RangeKey)}>
      <option value="1h">1 hour</option><option value="24h">24 hours</option><option value="7d">7 days</option><option value="30d">30 days</option>
    </select></label><label>Node<select value={historyNode} onChange={(event) => setHistoryNode(event.target.value as "irrigation" | "storage")}>
      <option value="irrigation">Irrigation / weather</option><option value="storage">Storage</option>
    </select></label><span className="muted">{history.length} stored readings</span></div>
    <TrendCharts points={history} keys={allKeys} />
  </section>;

  return <div className="app-shell">
    <header className="topbar">
      <a className="brand" href="#" onClick={(event) => { event.preventDefault(); setPage("dashboard"); }}>
        <span className="brand-mark" aria-hidden="true">A</span><span><b>AgroPulse</b><small>FIELD &amp; STORAGE</small></span>
      </a>
      <nav className="main-nav" aria-label="Main navigation">
        {pages.map((item) => <button key={item} className={page === item ? "active" : ""} onClick={() => setPage(item)}>{navLabel(item)}</button>)}
      </nav>
      <div className="top-actions">
        <span className={`connection ${connection.toLowerCase()}`}><i />{statusText}</span>
        <button className="icon-button theme-toggle" onClick={() => setDark(!dark)} aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}>{dark ? "☀" : "◐"}</button>
        <select className="language-select" value={language} onChange={(event) => setLanguage(event.target.value as Language)} aria-label={t("language")}>
          <option value="en">EN</option><option value="hi">हिंदी</option><option value="mr">मराठी</option>
        </select>
      </div>
    </header>

    <main className="page-content">
      <div className="welcome-row">
        <div><p className="eyebrow">{profile.crop_name} · {t("farmConsole")}</p><h1>{page === "dashboard" ? t("atGlance") : navLabel(page)}</h1>
          <p className="muted">{lastUpdated ? `Last update ${lastUpdated}` : t("noData")}</p></div>
        <div className="node-health"><span className={`health-indicator ${onlineCount === 2 ? "healthy" : "partial"}`} />
          <span><b>{onlineCount}/2</b> {t("nodeHealth")}<small>ESP32 · ESP8266</small></span></div>
      </div>
      <AlertBanner snapshot={snapshot} t={t} />

      {page === "dashboard" && <>
        <div className="hero-grid">
          <section className="hero-card"><div className="hero-copy"><p className="eyebrow">{t("fieldStatus")}</p>
            <h2>{irr ? String(irr.system_status ?? (irr.is_raining ? "Rain detected" : "Monitoring field")) : t("noData")}</h2>
            <p>{irr ? `${t("soil")}: ${asNumber(irr.soil_moisture_pct, 0)}% · ${t("temperature")}: ${asNumber(irr.temperature_c)}°C` : "Live values will appear when Firebase nodes respond."}</p>
          </div><span className={`hero-weather ${irr?.is_raining ? "rainy" : ""}`}>{irr?.is_raining ? "☔" : "☀"}</span></section>
          <PumpControlCard snapshot={snapshot} t={t} />
        </div>
        <div className="sensor-grid four">
          <SensorCard label={t("soil")} value={asNumber(irr?.soil_moisture_pct, 0)} unit="%" hint={String(irr?.soil_status ?? "—")} />
          <SensorCard label={t("temperature")} value={asNumber(irr?.temperature_c)} unit="°C" hint={`${t("humidity")} ${asNumber(irr?.humidity_pct, 0)}%`} />
          <SensorCard label="VPD" value={asNumber(irr?.vpd_kpa, 2)} unit="kPa" />
          <SensorCard label={t("rain")} value={irr?.is_raining === undefined ? "—" : irr.is_raining ? "Detected" : "No rain"} unit={typeof irr?.rain_intensity_pct === "number" ? `${asNumber(irr.rain_intensity_pct, 0)}%` : ""} />
        </div>
        <div className="two-column"><SiloGauge storage={stor} t={t} />
          <AdvisoryPanel advisories={advisories} language={language} t={t} /></div>
        <div className="stat-strip"><div><span>{t("runtime")}</span><b>{pumpStats.runtime_minutes.toFixed(1)} min</b></div>
          <div><span>{t("water")}</span><b>{pumpStats.estimated_water_l.toFixed(0)} L</b></div>
          <div><span>Rain forecast</span><b>{forecast.available ? `${forecast.hourly[0]?.precipitation_probability ?? "—"}% next hour` : "Unavailable"}</b></div></div>
      </>}

      {page === "irrigation" && <>
        <PumpControlCard snapshot={snapshot} t={t} />
        <div className="sensor-grid four">
          <SensorCard label={t("soil")} value={asNumber(irr?.soil_moisture_pct, 0)} unit="%" hint={String(irr?.soil_status ?? "—")} />
          <SensorCard label={t("rain")} value={asNumber(irr?.rain_intensity_pct, 0)} unit="%" hint={String(irr?.rain_status ?? "—")} />
          <SensorCard label={t("temperature")} value={asNumber(irr?.temperature_c)} unit="°C" />
          <SensorCard label={t("humidity")} value={asNumber(irr?.humidity_pct)} unit="%" />
          <SensorCard label="Heat index" value={asNumber(irr?.heat_index_c)} unit="°C" />
          <SensorCard label="VPD" value={asNumber(irr?.vpd_kpa, 2)} unit="kPa" />
          <SensorCard label="CO / CH₄" value={`${asNumber(irr?.co_ppm)} / ${asNumber(irr?.ch4_lpg_ppm, 0)}`} unit="ppm" tone={irr?.gas_alert ? "critical-text" : ""} />
          <SensorCard label="CO₂ eq / NH₃" value={`${asNumber(irr?.co2_eq_ppm, 0)} / ${asNumber(irr?.nh3_ppm)}`} unit="ppm" />
        </div>
        <div className="two-column"><AdvisoryPanel advisories={advisories} language={language} t={t} />
          <section className="panel"><div className="panel-heading"><div><p className="eyebrow">{t("pumpAccounting")}</p><h2>{t("runtime")}</h2></div></div>
            <div className="large-stat">{pumpStats.runtime_minutes.toFixed(1)} <small>min</small></div><p>{t("water")}: {pumpStats.estimated_water_l.toFixed(0)} L, estimated from configured pump flow.</p>
            <p className="muted">Current node uptime: {irr?.uptime_sec == null ? "—" : `${irr.uptime_sec}s`}</p></section></div>
      </>}

      {page === "storage" && <>
        <SiloGauge storage={stor} t={t} />
        <div className="sensor-grid four"><SensorCard label={t("height")} value={asNumber(stor?.stock_height_cm)} unit="cm" />
          <SensorCard label="Distance" value={asNumber(stor?.distance_cm)} unit="cm" />
          <SensorCard label={t("space")} value={asNumber(stor?.available_space_cm)} unit="cm" />
          <SensorCard label="Total RFID scans" value={stor?.scan_count ?? "—"} /></div>
        <RfidLogTable snapshot={snapshot} t={t} />
      </>}

      {page === "analytics" && analytics}
      {page === "settings" && <SettingsPanel profile={profile} language={language} setLanguage={setLanguage} dark={dark} setDark={setDark} t={t} />}
      <RawInspector snapshot={snapshot} t={t} />
      <footer className="footer-note">AgroPulse reads live data from Firebase RTDB. This dashboard is read-only and never writes to the database.</footer>
    </main>
  </div>;
}

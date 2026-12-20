import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api, historyCsvUrl } from "./api/client";
import { useLive } from "./api/useLive";
import type { Advisory, CropProfile, Forecast, HistoryPoint, LiveNode, NodeState, RangeKey } from "./api/types";
import {
  AdvisoryPanel, AlertBanner, PumpControlCard, RawInspector, RfidLogTable, SensorCard,
  SettingsPanel, SiloGauge, TrendCharts,
} from "./components/FieldComponents";
import { KisanPlanLogo } from "./components/KisanPlanLogo";
import { DemoPanel, InventoryPanel, NewsResources, PlanningPanel } from "./components/LocalFarmTools";
import { translate, type Language, type TranslationKey } from "./i18n/translations";

type Page = "dashboard" | "planning" | "irrigation" | "storage" | "inventory" | "news" | "analytics" | "demo" | "settings";
type Notice = { id: string; title: string; detail: string; page: Page };
const pages: Page[] = ["dashboard", "planning", "irrigation", "storage", "inventory", "news", "analytics", "demo", "settings"];
const locales: Record<Language, string> = { en: "en-IN", hi: "hi-IN", mr: "mr-IN" };
const asNumber = (value: unknown, digits = 1): string =>
  typeof value === "number" && Number.isFinite(value) ? value.toFixed(digits) : "—";

function validSensorNumber(node: LiveNode | null | undefined, state: NodeState | undefined, key: string, statusKey?: string): number | null {
  if (state !== "ONLINE") return null;
  const sensorStatus = statusKey ? node?.[statusKey] : undefined;
  if (typeof sensorStatus === "string" && /sensor error|calibration required|offline/i.test(sensorStatus)) return null;
  const value = node?.[key];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function sensorStateHint(state: NodeState | undefined, sensorStatus: unknown, t: (key: TranslationKey) => string): string {
  if (state !== "ONLINE") return t("sensorOffline");
  if (typeof sensorStatus === "string" && /sensor error|calibration required/i.test(sensorStatus)) return t("sensorError");
  return typeof sensorStatus === "string" && sensorStatus ? sensorStatus : "";
}

function validLanguage(value: string | null): value is Language {
  return value === "en" || value === "hi" || value === "mr";
}

function pageFromLocation(): Page {
  const page = new URLSearchParams(location.search).get("page");
  return pages.includes(page as Page) ? page as Page : "dashboard";
}

function loadReadNoticeIds(): string[] {
  try {
    const stored = JSON.parse(localStorage.getItem("kisanplan-read-notices") ?? "[]") as unknown;
    return Array.isArray(stored) && stored.every((id) => typeof id === "string") ? stored : [];
  } catch {
    return [];
  }
}

export default function App() {
  const { snapshot, connection } = useLive();
  const [page, setPage] = useState<Page>(pageFromLocation);
  const [language, setLanguage] = useState<Language>(() => {
    const stored = localStorage.getItem("kisanplan-language");
    return validLanguage(stored) ? stored : "mr";
  });
  const [profile, setProfile] = useState<CropProfile | null>(null);
  const [advisories, setAdvisories] = useState<Advisory[]>([]);
  const [forecast, setForecast] = useState<Forecast>({ available: false, hourly: [] });
  const [history, setHistory] = useState<HistoryPoint[]>([]);
  const [range, setRange] = useState<RangeKey>("24h");
  const [historyNode, setHistoryNode] = useState<"irrigation" | "storage">("irrigation");
  const [pumpStats, setPumpStats] = useState<{ runtime_minutes: number; estimated_water_l: number } | null>(null);
  const [lastUpdated, setLastUpdated] = useState("");
  const [dataError, setDataError] = useState("");
  const [openPopover, setOpenPopover] = useState<"notifications" | "quick" | "profile" | null>(null);
  const [readNoticeIds, setReadNoticeIds] = useState<string[]>(loadReadNoticeIds);
  const navRef = useRef<HTMLElement>(null);
  const t = useCallback((key: TranslationKey) => translate(language, key), [language]);
  const irr = snapshot?.irrigation;
  const stor = snapshot?.storage;
  const irrigationState = snapshot?.health.esp32?.state;
  const storageState = snapshot?.health.esp8266?.state;
  const soilMoisture = validSensorNumber(irr, irrigationState, "soil_moisture_pct", "soil_status");
  const temperature = validSensorNumber(irr, irrigationState, "temperature_c");
  const humidity = validSensorNumber(irr, irrigationState, "humidity_pct");
  const rainIntensity = validSensorNumber(irr, irrigationState, "rain_intensity_pct", "rain_status");
  const storageFill = validSensorNumber(stor, storageState, "fill_pct", "stock_status");
  const navLabel = useMemo(() => (name: Page) => t(name), [t]);

  const navigatePage = useCallback((nextPage: Page) => {
    const url = new URL(location.href);
    if (nextPage === "dashboard") url.searchParams.delete("page");
    else url.searchParams.set("page", nextPage);
    window.history.pushState({ page: nextPage }, "", `${url.pathname}${url.search}${url.hash}`);
    setPage(nextPage);
    setOpenPopover(null);
  }, []);

  useEffect(() => {
    localStorage.setItem("kisanplan-language", language);
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    const onPopState = () => setPage(pageFromLocation());
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  useEffect(() => {
    const keepActiveItemVisible = () => {
      const nav = navRef.current;
      const activeItem = nav?.querySelector<HTMLButtonElement>('[aria-current="page"]');
      if (!nav || !activeItem) return;
      const navBounds = nav.getBoundingClientRect();
      const itemBounds = activeItem.getBoundingClientRect();
      if (itemBounds.left < navBounds.left) nav.scrollLeft -= navBounds.left - itemBounds.left;
      else if (itemBounds.right > navBounds.right) nav.scrollLeft += itemBounds.right - navBounds.right;
    };
    keepActiveItemVisible();
    window.addEventListener("resize", keepActiveItemVisible);
    return () => window.removeEventListener("resize", keepActiveItemVisible);
  }, [language, page]);

  useEffect(() => {
    const closeMenus = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") setOpenPopover(null);
    };
    const closeOutside = (event: MouseEvent) => {
      if (event.target instanceof Element && !event.target.closest(".popover-anchor")) setOpenPopover(null);
    };
    window.addEventListener("keydown", closeMenus);
    document.addEventListener("mousedown", closeOutside);
    return () => {
      window.removeEventListener("keydown", closeMenus);
      document.removeEventListener("mousedown", closeOutside);
    };
  }, []);

  useEffect(() => {
    localStorage.setItem("kisanplan-read-notices", JSON.stringify(readNoticeIds));
  }, [readNoticeIds]);

  useEffect(() => {
    let active = true;
    void api.profile().then((value) => { if (active) setProfile(value); }).catch((error: unknown) => {
      if (active) setDataError(error instanceof Error ? error.message : "Farm profile could not be loaded.");
    });
    const loadAdvice = async () => {
      try {
        const result = await api.advisories();
        if (active) {
          setAdvisories(result.advisories);
          setForecast(result.forecast);
          setDataError("");
        }
      } catch (error: unknown) {
        if (active) setDataError(error instanceof Error ? error.message : "Farm advisories could not be loaded.");
      }
    };
    void loadAdvice();
    const timer = window.setInterval(() => void loadAdvice(), 30 * 60 * 1000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);

  useEffect(() => {
    if (snapshot?.received_at) setLastUpdated(new Date(snapshot.received_at).toLocaleTimeString(locales[language]));
  }, [language, snapshot?.received_at]);

  useEffect(() => {
    if (page !== "analytics" && page !== "dashboard") return;
    let active = true;
    const node = page === "dashboard" ? "irrigation" : historyNode;
    const selectedRange = page === "dashboard" ? "24h" : range;
    void api.history(node, selectedRange).then((points) => { if (active) setHistory(points); }).catch((error: unknown) => {
      if (active) setDataError(error instanceof Error ? error.message : "History could not be loaded.");
    });
    return () => { active = false; };
  }, [historyNode, page, range, snapshot?.received_at]);

  useEffect(() => {
    let active = true;
    const load = () => void api.pumpRuns().then((stats) => { if (active) setPumpStats(stats); }).catch((error: unknown) => {
      if (active) setDataError(error instanceof Error ? error.message : "Pump history could not be loaded.");
    });
    load();
    const timer = window.setInterval(load, 30_000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);

  const statusText = connection === "LIVE" ? t("live") : connection === "OFFLINE" ? t("offline") : t("reconnecting");
  const onlineCount = Object.values(snapshot?.health ?? {}).filter((node) => node.state === "ONLINE").length;
  const allKeys = historyNode === "irrigation"
    ? ["soil_moisture_pct", "temperature_c", "humidity_pct", "vpd_kpa", "aqi"]
    : ["fill_pct", "stock_height_cm", "estimated_volume_l"];
  const rainStatus = irrigationState === "ONLINE" && typeof irr?.is_raining === "boolean"
    ? irr.is_raining ? t("rainTitle") : t("noRain")
    : t("sensorOffline");
  const notices = useMemo<Notice[]>(() => {
    const active: Notice[] = [];
    if (snapshot?.health.esp32?.state === "ONLINE" && snapshot.irrigation?.gas_alert) active.push({ id: "gas", title: t("safety"), detail: t("gasActive"), page: "irrigation" });
    if (snapshot?.health.esp8266?.state === "ONLINE" && snapshot.storage?.tamper_alert) active.push({ id: "tamper", title: t("tamperTitle"), detail: t("tamperMessage"), page: "storage" });
    if (snapshot?.health.esp32?.state === "ONLINE" && snapshot.irrigation?.is_raining) active.push({ id: "rain", title: t("rainTitle"), detail: t("rainMessage"), page: "irrigation" });
    advisories.forEach((item, index) => active.push({
      id: `advisory-${index}-${item.title}`,
      title: item.title,
      detail: item.message,
      page: item.source.toLowerCase().includes("storage") ? "storage" : "irrigation",
    }));
    return active;
  }, [advisories, snapshot?.health.esp32?.state, snapshot?.health.esp8266?.state, snapshot?.irrigation?.gas_alert, snapshot?.irrigation?.is_raining, snapshot?.storage?.tamper_alert, t]);
  const unreadCount = notices.filter((item) => !readNoticeIds.includes(item.id)).length;
  const analytics = <section className="panel analytics-panel">
    <div className="panel-heading"><div><p className="eyebrow">{t("analytics")}</p><h2>{t("historicReadings")}</h2></div>
      <a className="button export-button" href={historyCsvUrl(historyNode, range)}>{t("export")}</a></div>
    <div className="filters-row"><label>{t("range")}<select value={range} onChange={(event) => setRange(event.target.value as RangeKey)}>
      <option value="1h">1h</option><option value="24h">24h</option><option value="7d">7d</option><option value="30d">30d</option>
    </select></label><label>{t("connectedNodes")}<select value={historyNode} onChange={(event) => setHistoryNode(event.target.value as "irrigation" | "storage")}>
      <option value="irrigation">{t("irrigation")}</option><option value="storage">{t("storage")}</option>
    </select></label><span className="muted">{history.length} {t("records")}</span></div>
    <TrendCharts points={history} keys={allKeys} t={t} />
  </section>;

  return <div className="app-shell">
    <header className="topbar">
      <a className="brand" href="/" onClick={(event) => { event.preventDefault(); navigatePage("dashboard"); }}>
        <KisanPlanLogo theme="dark" />
        <span className="brand-tagline">{t("brandTagline")}</span>
      </a>
      <div className="top-actions">
        <div className="popover-anchor">
          <button className="icon-button notification-button" aria-label={`${t("notifications")}${unreadCount ? `, ${unreadCount}` : ""}`} aria-expanded={openPopover === "notifications"} onClick={() => setOpenPopover(openPopover === "notifications" ? null : "notifications")}>
            ♧{unreadCount > 0 && <span className="notification-count">{unreadCount}</span>}
          </button>
          {openPopover === "notifications" && <div className="header-popover notification-popover">
            <div className="popover-heading"><b>{t("notifications")}</b><button type="button" onClick={() => setReadNoticeIds(notices.map((notice) => notice.id))}>{t("markAllRead")}</button></div>
            {notices.length ? notices.map((notice) => <button className={`notice-item ${readNoticeIds.includes(notice.id) ? "is-read" : ""}`} key={notice.id} onClick={() => {
              setReadNoticeIds((ids) => ids.includes(notice.id) ? ids : [...ids, notice.id]);
              navigatePage(notice.page);
            }}>
              <span className="notice-dot" /><span><b>{notice.title}</b><small>{notice.detail}</small></span>
            </button>) : <p className="popover-empty">{t("noNotifications")}</p>}
          </div>}
        </div>
        <div className="popover-anchor">
          <button className="icon-button add-button" aria-label={t("quickLinks")} aria-expanded={openPopover === "quick"} onClick={() => setOpenPopover(openPopover === "quick" ? null : "quick")}>＋</button>
          {openPopover === "quick" && <div className="header-popover quick-popover">
            <b>{t("quickLinks")}</b>
            {(["planning", "irrigation", "storage", "inventory", "news", "analytics", "demo", "settings"] as Page[]).map((item) => <button key={item} onClick={() => navigatePage(item)}>{navLabel(item)} <span>↗</span></button>)}
          </div>}
        </div>
        <span className={`connection ${connection.toLowerCase()}`}><i />{statusText}</span>
        <div className="popover-anchor profile-anchor">
          <button className="profile-avatar" aria-label={t("farmProfile")} aria-expanded={openPopover === "profile"} onClick={() => setOpenPopover(openPopover === "profile" ? null : "profile")}>⌂</button>
          {openPopover === "profile" && <div className="header-popover profile-popover">
            <b>{profile?.crop_name ?? t("farmProfile")}</b><small>{t("profileUnavailable")}</small>
            <button onClick={() => navigatePage("settings")}>{t("settings")} <span>↗</span></button>
          </div>}
        </div>
        <select className="language-select" value={language} onChange={(event) => setLanguage(event.target.value as Language)} aria-label={t("language")}>
          <option value="mr">{t("marathi")}</option><option value="hi">{t("hindi")}</option><option value="en">{t("english")}</option>
        </select>
      </div>
    </header>

    <nav ref={navRef} className="main-nav" aria-label="Main navigation">
      {pages.map((item) => {
        const icons: Record<Page, string> = { dashboard: "▦", planning: "✓", irrigation: "◉", storage: "◫", inventory: "▤", news: "▧", analytics: "⌁", demo: "◇", settings: "⚙" };
        return <button key={item} className={page === item ? "active" : ""} aria-current={page === item ? "page" : undefined} onClick={() => navigatePage(item)}>
          <span className="nav-icon" aria-hidden="true">{icons[item]}</span><span>{navLabel(item)}</span>
        </button>;
      })}
    </nav>

    <main className="page-content">
      <div className="welcome-row">
        <div><p className="eyebrow">{profile?.crop_name ?? t("farmConsole")} · {t("farmConsole")}</p><h1>{page === "dashboard" ? t("atGlance") : navLabel(page)}</h1>
          <p className="muted">{lastUpdated ? `${t("lastUpdated")} ${lastUpdated}` : t("noData")}</p></div>
        <div className="node-health"><span className={`health-indicator ${onlineCount === 2 ? "healthy" : "partial"}`} />
          <span><b>{onlineCount}/2</b> {t("nodeHealth")}<small>ESP32 · ESP8266</small></span></div>
      </div>
      {dataError && <div className="data-error" role="status">{dataError}</div>}
      <AlertBanner snapshot={snapshot} t={t} />

      {page === "dashboard" && <>
        <div className="sensor-grid four">
          <SensorCard label={t("connectedNodes")} value={`${onlineCount}/2`} hint={connection === "LIVE" ? t("live") : statusText} />
          <SensorCard label={t("cropName")} value={profile?.crop_name ?? "—"} hint={profile ? t("farmProfile") : t("noData")} />
          <SensorCard label={t("soil")} value={asNumber(soilMoisture, 0)} unit="%" hint={sensorStateHint(irrigationState, irr?.soil_status, t)} />
          <SensorCard label={t("storageFill")} value={asNumber(storageFill, 0)} unit="%" hint={sensorStateHint(storageState, stor?.stock_status, t)} />
        </div>
        <section className="dashboard-grid">
          <div className="main-column">
            <section className="glass-panel health-panel">
              <div className="panel-title"><div><h2>{t("fieldOverview")}</h2><p>{t("liveReadings")}</p></div></div>
              <div className="overview-sensors">
                <SensorCard label={t("soil")} value={asNumber(soilMoisture, 0)} unit="%" hint={sensorStateHint(irrigationState, irr?.soil_status, t)} />
                <SensorCard label={t("temperatureShort")} value={asNumber(temperature)} unit="°C" hint={sensorStateHint(irrigationState, undefined, t)} />
                <SensorCard label={t("humidityShort")} value={asNumber(humidity, 0)} unit="%" hint={sensorStateHint(irrigationState, undefined, t)} />
                <SensorCard label={t("rainStatus")} value={rainStatus} />
              </div>
            </section>
          </div>

          <aside className="right-column">
            <section className="glass-panel weather-panel">
              <div className="panel-title"><div><h2>{t("temperature")}</h2><p>{forecast.available ? `${forecast.hourly.length} ${t("nextHour")}` : t("forecastUnavailable")}</p></div></div>
              <div className="weather-main"><strong>{temperature === null ? "—" : `${asNumber(temperature, 0)}°C`}</strong><span>{rainStatus}</span><b aria-hidden="true">{rainStatus === t("rainTitle") ? "☂" : "☀"}</b></div>
              <div className="weather-meta"><div><span>{t("humidityShort")}</span><b>{humidity === null ? "—" : `${asNumber(humidity, 0)}%`}</b></div><div><span>{t("rainStatus")}</span><b>{rainIntensity === null ? "—" : `${asNumber(rainIntensity, 0)}%`}</b></div><div><span>{t("nextHour")}</span><b>{forecast.available ? `${forecast.hourly[0]?.precipitation_probability ?? "—"}%` : "—"}</b></div></div>
              {forecast.available && <div className="forecast-row">{forecast.hourly.slice(0, 5).map((item) => <div key={item.time}><span>{new Date(item.time).toLocaleTimeString(locales[language], { hour: "numeric" })}</span><b>{item.precipitation_probability ?? "—"}%</b><strong>{item.temperature_c == null ? "—" : `${item.temperature_c}°`}</strong></div>)}</div>}
            </section>
            <section className="glass-panel soil-panel">
              <div className="panel-title"><div><h2>{t("storage")}</h2><p>{t("liveReadings")}</p></div></div>
              <div className="soil-nutrients"><SensorCard label={t("storageFill")} value={asNumber(storageFill, 0)} unit="%" /><SensorCard label={t("height")} value={asNumber(validSensorNumber(stor, storageState, "stock_height_cm", "stock_status"))} unit="cm" /></div>
              <div className="organic"><div><span>{t("security")}</span><b>{storageState === "ONLINE" ? String(stor?.security_status ?? "—") : t("dataUnavailable")}</b></div>{storageFill !== null && <progress value={Math.max(0, Math.min(100, storageFill))} max={100}>{storageFill}%</progress>}<small>{sensorStateHint(storageState, stor?.stock_status, t)}</small></div>
            </section>
          </aside>
        </section>

        <section className="bottom-grid">
          <section className="glass-panel tasks-panel">
            <div className="panel-title"><h2>{t("connectedNodes")}</h2></div>
            {Object.entries(snapshot?.health ?? {}).map(([node, state]) => <div className="task-row" key={node}>
              <span className="task-icon">{state.state === "ONLINE" ? "●" : "!"}</span>
              <div><b>{node === "esp32" ? t("nodeIrrigation") : t("nodeStorage")}</b><small>{state.message}</small></div>
              <em>{t(state.state === "ONLINE" ? "online" : state.state === "DEGRADED" ? "degraded" : "offline")}</em>
            </div>)}
            {!snapshot && <p className="muted">{t("noFieldReadings")}</p>}
            <button className="view-link" onClick={() => navigatePage("irrigation")}>{t("viewIrrigation")}</button>
          </section>
          <section className="glass-panel moisture-panel">
            <div className="panel-title"><h2>{t("soil")} · {t("historicReadings")}</h2><button className="view-link" onClick={() => navigatePage("analytics")}>{t("analytics")}</button></div>
            <TrendCharts points={history} keys={["soil_moisture_pct"]} t={t} />
          </section>
          <section className="glass-panel crops-panel">
            <div className="panel-title"><h2>{t("advice")}</h2><p>{t("fieldActions")}</p></div>
            {advisories.length ? <AdvisoryPanel advisories={advisories.slice(0, 2)} language={language} t={t} /> : <p className="muted">{t("noNotifications")}</p>}
          </section>
        </section>
      </>}

      {page === "irrigation" && <>
        <PumpControlCard snapshot={snapshot} t={t} />
        <div className="sensor-grid four">
          <SensorCard label={t("soil")} value={asNumber(soilMoisture, 0)} unit="%" hint={sensorStateHint(irrigationState, irr?.soil_status, t)} />
          <SensorCard label={t("rain")} value={asNumber(rainIntensity, 0)} unit="%" hint={sensorStateHint(irrigationState, irr?.rain_status, t)} />
          <SensorCard label={t("temperature")} value={asNumber(temperature)} unit="°C" hint={sensorStateHint(irrigationState, undefined, t)} />
          <SensorCard label={t("humidity")} value={asNumber(humidity)} unit="%" hint={sensorStateHint(irrigationState, undefined, t)} />
          <SensorCard label={t("heatIndex")} value={asNumber(validSensorNumber(irr, irrigationState, "heat_index_c"))} unit="°C" hint={t("calculatedIndicator")} />
          <SensorCard label="VPD" value={asNumber(validSensorNumber(irr, irrigationState, "vpd_kpa"), 2)} unit="kPa" hint={t("calculatedIndicator")} />
          <SensorCard label={t("gasSensorRaw")} value={`${asNumber(validSensorNumber(irr, irrigationState, "co_ppm"))} / ${asNumber(validSensorNumber(irr, irrigationState, "ch4_lpg_ppm"), 0)}`} hint={t("uncalibrated")} tone={irrigationState === "ONLINE" && irr?.gas_alert ? "critical-text" : ""} />
          <SensorCard label={t("gasSensorRaw")} value={`${asNumber(validSensorNumber(irr, irrigationState, "co2_eq_ppm"), 0)} / ${asNumber(validSensorNumber(irr, irrigationState, "nh3_ppm"))}`} hint={t("uncalibrated")} />
        </div>
        <div className="two-column"><AdvisoryPanel advisories={advisories} language={language} t={t} />
          <section className="panel"><div className="panel-heading"><div><p className="eyebrow">{t("pumpAccounting")}</p><h2>{t("runtime")}</h2></div></div>
            <div className="large-stat">{pumpStats ? pumpStats.runtime_minutes.toFixed(1) : "—"} <small>min</small></div><p>{t("water")}: {pumpStats ? `${pumpStats.estimated_water_l.toFixed(0)} L` : "—"}</p>
            <p className="muted">{t("currentUptime")}: {irrigationState === "ONLINE" && irr?.uptime_sec != null ? `${irr.uptime_sec}s` : t("sensorOffline")}</p></section></div>
      </>}

      {page === "storage" && <>
        <SiloGauge storage={stor} nodeState={storageState} t={t} />
        <div className="sensor-grid four"><SensorCard label={t("height")} value={asNumber(validSensorNumber(stor, storageState, "stock_height_cm", "stock_status"))} unit="cm" />
          <SensorCard label={t("distance")} value={asNumber(validSensorNumber(stor, storageState, "distance_cm", "stock_status"))} unit="cm" />
          <SensorCard label={t("space")} value={asNumber(validSensorNumber(stor, storageState, "available_space_cm", "stock_status"))} unit="cm" />
          <SensorCard label={t("totalRfidScans")} value={storageState === "ONLINE" ? stor?.scan_count ?? "—" : "—"} hint={sensorStateHint(storageState, undefined, t)} /></div>
        <RfidLogTable snapshot={snapshot} t={t} />
      </>}

      {page === "planning" && <PlanningPanel t={t} />}
      {page === "inventory" && <InventoryPanel t={t} />}
      {page === "news" && <NewsResources t={t} />}
      {page === "demo" && <DemoPanel t={t} />}
      {page === "analytics" && analytics}
      {page === "settings" && (profile
        ? <SettingsPanel profile={profile} language={language} setLanguage={setLanguage} t={t} />
        : <section className="panel"><p className="muted">{t("noData")}</p></section>)}
      <RawInspector snapshot={snapshot} t={t} />
      <footer className="footer-note">KisanPlan · {t("liveReadings")} · Firebase RTDB</footer>
    </main>
  </div>;
}

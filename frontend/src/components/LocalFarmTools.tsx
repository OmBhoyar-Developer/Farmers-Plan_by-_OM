import { useMemo, useState } from "react";
import type { FormEvent } from "react";
import { SensorCard } from "./FieldComponents";
import type { TranslationKey } from "../i18n/translations";

type T = (key: TranslationKey) => string;
type FarmTask = { id: string; title: string; crop: string; dueDate: string; done: boolean };
type StockItem = { id: string; name: string; quantity: number; unit: string };

function readList<T>(key: string, isItem: (value: unknown) => value is T): { items: T[]; error: boolean } {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return { items: [], error: false };
    const value: unknown = JSON.parse(raw);
    if (Array.isArray(value) && value.every(isItem)) return { items: value, error: false };
    return { items: [], error: true };
  } catch {
    return { items: [], error: true };
  }
}

function useBrowserList<T>(key: string, isItem: (value: unknown) => value is T) {
  const [initial] = useState(() => readList(key, isItem));
  const [items, setItems] = useState(initial.items);
  const [error, setError] = useState(initial.error);
  const update = (next: T[]): boolean => {
    try {
      localStorage.setItem(key, JSON.stringify(next));
      setItems(next);
      setError(false);
      return true;
    } catch {
      setError(true);
      return false;
    }
  };
  return { items, update, error };
}

const isFarmTask = (value: unknown): value is FarmTask => {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return typeof item.id === "string" && typeof item.title === "string"
    && typeof item.crop === "string" && typeof item.dueDate === "string" && typeof item.done === "boolean";
};

const isStockItem = (value: unknown): value is StockItem => {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return typeof item.id === "string" && typeof item.name === "string"
    && typeof item.quantity === "number" && Number.isFinite(item.quantity) && typeof item.unit === "string";
};

export function PlanningPanel({ t }: { t: T }) {
  const { items, update, error } = useBrowserList("kisanplan-farm-tasks", isFarmTask);
  const [title, setTitle] = useState("");
  const [crop, setCrop] = useState("");
  const [dueDate, setDueDate] = useState("");
  const sorted = useMemo(() => [...items].sort((a, b) => a.done === b.done
    ? a.dueDate.localeCompare(b.dueDate) : Number(a.done) - Number(b.done)), [items]);

  const addTask = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) return;
    if (!update([{ id: crypto.randomUUID(), title: cleanTitle, crop: crop.trim(), dueDate, done: false }, ...items])) return;
    setTitle("");
    setCrop("");
    setDueDate("");
  };

  return <section className="panel local-tools">
    <div className="panel-heading"><div><p className="eyebrow">{t("planning")}</p><h2>{t("farmTasks")}</h2></div><span className="status-chip">{t("browserSaved")}</span></div>
    <p className="muted">{t("browserStorageNotice")}</p>
    {error && <p className="data-error" role="alert">{t("localStorageError")}</p>}
    <form className="tool-form" onSubmit={addTask}>
      <label>{t("taskName")}<input value={title} onChange={(event) => setTitle(event.target.value)} required maxLength={120} /></label>
      <label>{t("cropName")}<input value={crop} onChange={(event) => setCrop(event.target.value)} maxLength={80} /></label>
      <label>{t("dueDate")}<input type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} /></label>
      <button className="button export-button" type="submit">{t("addTask")}</button>
    </form>
    <div className="local-list">
      {sorted.map((task) => <article className={`local-list-row ${task.done ? "is-complete" : ""}`} key={task.id}>
        <button className="button" type="button" aria-label={t(task.done ? "reopenTask" : "completeTask")} onClick={() => update(items.map((item) => item.id === task.id ? { ...item, done: !item.done } : item))}>{task.done ? "✓" : "○"}</button>
        <div><b>{task.title}</b><small>{[task.crop, task.dueDate].filter(Boolean).join(" · ") || t("noTaskDetails")}</small></div>
        <button className="view-link" type="button" aria-label={t("deleteTask")} onClick={() => update(items.filter((item) => item.id !== task.id))}>{t("delete")}</button>
      </article>)}
      {!sorted.length && <p className="muted">{t("noTasks")}</p>}
    </div>
  </section>;
}

export function InventoryPanel({ t }: { t: T }) {
  const { items, update, error } = useBrowserList("kisanplan-inventory", isStockItem);
  const [name, setName] = useState("");
  const [quantity, setQuantity] = useState("");
  const [unit, setUnit] = useState("");

  const addItem = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanName = name.trim();
    const amount = Number(quantity);
    if (!cleanName || !Number.isFinite(amount) || amount < 0 || !unit.trim()) return;
    if (!update([{ id: crypto.randomUUID(), name: cleanName, quantity: amount, unit: unit.trim() }, ...items])) return;
    setName("");
    setQuantity("");
    setUnit("");
  };

  return <section className="panel local-tools">
    <div className="panel-heading"><div><p className="eyebrow">{t("inventory")}</p><h2>{t("inventoryRecords")}</h2></div><span className="status-chip">{t("browserSaved")}</span></div>
    <p className="muted">{t("browserStorageNotice")}</p>
    {error && <p className="data-error" role="alert">{t("localStorageError")}</p>}
    <form className="tool-form" onSubmit={addItem}>
      <label>{t("itemName")}<input value={name} onChange={(event) => setName(event.target.value)} required maxLength={100} /></label>
      <label>{t("quantity")}<input type="number" min="0" step="any" value={quantity} onChange={(event) => setQuantity(event.target.value)} required /></label>
      <label>{t("unit")}<input value={unit} onChange={(event) => setUnit(event.target.value)} required maxLength={24} /></label>
      <button className="button export-button" type="submit">{t("addItem")}</button>
    </form>
    <div className="local-list">
      {items.map((item) => <article className="local-list-row" key={item.id}>
        <div><b>{item.name}</b><small>{t("inventoryOnDevice")}</small></div>
        <strong>{item.quantity} {item.unit}</strong>
        <button className="view-link" type="button" aria-label={t("deleteItem")} onClick={() => update(items.filter((entry) => entry.id !== item.id))}>{t("delete")}</button>
      </article>)}
      {!items.length && <p className="muted">{t("noInventory")}</p>}
    </div>
  </section>;
}

export function NewsResources({ t }: { t: T }) {
  const resources = [
    { label: t("agricultureMinistry"), href: "https://agriwelfare.gov.in/en" },
    { label: t("weatherDepartment"), href: "https://mausam.imd.gov.in/" },
    { label: t("pmKisanPortal"), href: "https://pmkisan.gov.in/" },
  ];
  return <section className="panel local-tools">
    <div className="panel-heading"><div><p className="eyebrow">{t("news")}</p><h2>{t("officialResources")}</h2></div><span className="status-chip">{t("externalLinks")}</span></div>
    <p className="muted">{t("newsProviderUnavailable")}</p>
    <div className="local-list">
      {resources.map((resource) => <a className="resource-link" href={resource.href} key={resource.href} target="_blank" rel="noreferrer">
        <span><b>{resource.label}</b><small>{t("opensExternalSite")}</small></span><span aria-hidden="true">↗</span>
      </a>)}
    </div>
  </section>;
}

export function DemoPanel({ t }: { t: T }) {
  return <section className="panel demo-workspace">
    <div className="panel-heading"><div><p className="eyebrow">{t("demoMode")}</p><h2>{t("demoWorkspace")}</h2></div><span className="status-chip demo-chip">{t("sampleOnly")}</span></div>
    <p className="demo-warning">{t("demoSeparationNotice")}</p>
    <div className="sensor-grid four">
      <SensorCard label={t("soil")} value="42" unit="%" hint={t("sampleOnly")} />
      <SensorCard label={t("temperature")} value="23.5" unit="°C" hint={t("sampleOnly")} />
      <SensorCard label={t("humidity")} value="61" unit="%" hint={t("sampleOnly")} />
      <SensorCard label={t("storageFill")} value="68" unit="%" hint={t("sampleOnly")} />
    </div>
    <p className="muted">{t("demoNoDeviceImpact")}</p>
  </section>;
}

export type NodeState = "ONLINE" | "DEGRADED" | "OFFLINE";
export type Severity = "INFO" | "ACTION" | "WARNING" | "CRITICAL";
export type RangeKey = "1h" | "24h" | "7d" | "30d";
export type LiveNode = Record<string, string | number | boolean | null | undefined>;

export interface Snapshot {
  irrigation: LiveNode | null;
  storage: LiveNode | null;
  rfid_logs: Array<LiveNode & { key: string }>;
  health: Record<string, { state: NodeState; last_seen: string | null; uptime_sec: number | null; message: string }>;
  received_at: string;
}

export interface Advisory {
  severity: Severity;
  title: string;
  message: string;
  source: string;
}

export interface Forecast {
  available: boolean;
  hourly: Array<{ time: string; precipitation_probability: number | null; precipitation_mm: number | null; temperature_c: number | null }>;
  message?: string;
}

export interface CropProfile {
  crop_name: string;
  soil_on_pct: number;
  soil_off_pct: number;
  bin_height_cm: number;
  bin_area_cm2: number;
  latitude: number;
  longitude: number;
}

export interface HistoryPoint {
  recorded_at: string;
  values: LiveNode;
}

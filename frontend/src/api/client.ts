import type { Advisory, CropProfile, Forecast, HistoryPoint, RangeKey, Snapshot } from "./types";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null) as { detail?: string } | null;
    throw new Error(body?.detail ?? `Request failed (${response.status})`);
  }
  return response.json() as Promise<T>;
}

export const api = {
  live: () => request<Snapshot>("/api/telemetry/live"),
  advisories: () => request<{ advisories: Advisory[]; forecast: Forecast }>("/api/advisory"),
  history: (node: "irrigation" | "storage", range: RangeKey) =>
    request<HistoryPoint[]>(`/api/telemetry/history/${node}?range=${range}`),
  pumpRuns: () => request<{ runs: Array<Record<string, string | number | null>>; runtime_minutes: number; estimated_water_l: number }>("/api/telemetry/pump-runs"),
  profile: () => request<CropProfile | null>("/api/control/crop-profile"),
};

export function historyCsvUrl(node: "irrigation" | "storage", range: RangeKey): string {
  return `/api/reports/history.csv?node=${node}&range=${range}`;
}

export const rfidCsvUrl = "/api/reports/rfid.csv";

import { useEffect, useState } from "react";
import { api } from "./client";
import type { Snapshot } from "./types";

export type ConnectionState = "LIVE" | "RECONNECTING" | "OFFLINE";

export function useLive() {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [connection, setConnection] = useState<ConnectionState>("RECONNECTING");

  useEffect(() => {
    let active = true;
    let socket: WebSocket | null = null;
    let reconnectTimer = 0;
    let fallbackTimer = 0;
    let retries = 0;

    const fallback = async () => {
      try {
        const fresh = await api.live();
        if (active) {
          setSnapshot(fresh);
          setConnection("LIVE");
        }
      } catch {
        if (active && socket?.readyState !== WebSocket.OPEN) setConnection("OFFLINE");
      }
    };
    const connect = () => {
      if (!active) return;
      setConnection(retries ? "RECONNECTING" : "OFFLINE");
      const protocol = location.protocol === "https:" ? "wss:" : "ws:";
      socket = new WebSocket(`${protocol}//${location.host}/ws`);
      socket.onopen = () => {
        retries = 0;
        setConnection("LIVE");
        void fallback();
      };
      socket.onmessage = (event: MessageEvent<string>) => {
        try {
          const message = JSON.parse(event.data) as { type: string; data: Snapshot };
          if (message.type === "snapshot" && active) {
            setSnapshot(message.data);
            setConnection("LIVE");
          }
        } catch {
          setConnection("RECONNECTING");
        }
      };
      socket.onerror = () => setConnection("RECONNECTING");
      socket.onclose = () => {
        if (!active) return;
        setConnection("RECONNECTING");
        retries += 1;
        reconnectTimer = window.setTimeout(connect, Math.min(1000 * 2 ** Math.min(retries, 5), 30_000));
      };
    };
    void fallback();
    fallbackTimer = window.setInterval(() => void fallback(), 10_000);
    connect();
    return () => {
      active = false;
      window.clearTimeout(reconnectTimer);
      window.clearInterval(fallbackTimer);
      socket?.close();
    };
  }, []);

  return { snapshot, connection };
}

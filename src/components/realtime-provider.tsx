"use client";

import { createContext, useContext, useEffect, useReducer, useState } from "react";
import type { ChangeEvent, Data, Resource, Row, ServerMessage, Snapshot } from "@/lib/schema";

type Status = "connecting" | "open" | "reconnecting";
type State = Snapshot & { flash: Record<string, number> };
type Action = ServerMessage | { type: "clear-flash"; id: string; seq: number };

type Realtime = State & { status: Status; canEdit: boolean };

const RealtimeContext = createContext<Realtime | null>(null);

const SESSION_EXPIRED = 4401;
const FLASH_MS = 2000;

function applyChange(data: Data, { action, resource, row }: ChangeEvent): Data {
  const rows = data[resource] as Row[];
  const others = rows.filter((r) => r.id !== row.id);
  const exists = others.length !== rows.length;
  const next =
    action === "deleted" ? others : exists ? rows.map((r) => (r.id === row.id ? row : r)) : [...rows, row];
  return { ...data, [resource]: next };
}

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case "snapshot":
      return { ...state, data: action.data, activity: action.activity };
    case "change": {
      const { event } = action;
      return {
        data: applyChange(state.data, event),
        activity: [event, ...state.activity].slice(0, 30),
        flash: { ...state.flash, [event.row.id]: event.seq },
      };
    }
    case "clear-flash": {
      if (state.flash[action.id] !== action.seq) return state;
      const flash = { ...state.flash };
      delete flash[action.id];
      return { ...state, flash };
    }
  }
}

export function RealtimeProvider({
  initial,
  isAdmin,
  children,
}: {
  initial: Snapshot;
  isAdmin: boolean;
  children: React.ReactNode;
}) {
  const [state, dispatch] = useReducer(reducer, { ...initial, flash: {} });
  const [status, setStatus] = useState<Status>("connecting");

  useEffect(() => {
    let socket: WebSocket;
    let retry: ReturnType<typeof setTimeout>;
    let attempts = 0;
    let stopped = false;

    // A full page load on purpose: it drops all state from the ended session.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    const toLogin = () => window.location.assign("/login");

    const connect = () => {
      let opened = false;
      const scheme = window.location.protocol === "https:" ? "wss" : "ws";
      socket = new WebSocket(`${scheme}://${window.location.host}/ws`);

      socket.onopen = () => {
        opened = true;
        attempts = 0;
        setStatus("open");
      };
      socket.onmessage = ({ data }) => {
        const message = JSON.parse(data) as ServerMessage;
        dispatch(message);
        if (message.type === "change") {
          const { row, seq } = message.event;
          setTimeout(() => dispatch({ type: "clear-flash", id: row.id, seq }), FLASH_MS);
        }
      };
      socket.onclose = async ({ code }) => {
        if (stopped) return;
        if (code === SESSION_EXPIRED) return toLogin();
        setStatus("reconnecting");
        if (!opened) {
          // The browser hides the handshake status, so ask over HTTP whether
          // the session is still valid.
          const response = await fetch("/api/me").catch(() => null);
          if (stopped) return;
          if (response?.status === 401) return toLogin();
        }
        retry = setTimeout(connect, Math.min(1000 * 2 ** attempts++, 15_000));
      };
    };

    connect();
    return () => {
      stopped = true;
      clearTimeout(retry);
      socket.close();
    };
  }, []);

  // Rows are only updated by socket events, so editing waits for a connection.
  const canEdit = isAdmin && status === "open";
  return <RealtimeContext value={{ ...state, status, canEdit }}>{children}</RealtimeContext>;
}

export function useRealtime() {
  const value = useContext(RealtimeContext);
  if (!value) throw new Error("useRealtime must be used inside RealtimeProvider");
  return value;
}

export async function mutate(method: "POST" | "PATCH" | "DELETE", path: string, body?: unknown) {
  const response = await fetch(`/api/${path}`, {
    method,
    headers: body ? { "content-type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) {
    const result = await response.json().catch(() => null);
    throw new Error(result?.error ?? `Request failed (${response.status})`);
  }
}

export const recordPath = (resource: Resource, id: string) => `${resource}/${encodeURIComponent(id)}`;

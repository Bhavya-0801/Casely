"use client";

// A small per-browser activity log. Real actions in the app (opening evidence,
// asking the assistant, printing the report) are recorded here and shown on the
// Activity page. Storage failures are ignored: the log is a convenience, not a record.

import { useSyncExternalStore } from "react";

export interface ActivityEntry {
  at: string;
  action: string;
  target: string;
}

const KEY = "casely.activity.v1";
const LIMIT = 200;
const EMPTY: ActivityEntry[] = [];

let cache: ActivityEntry[] | null = null;
const listeners = new Set<() => void>();

function read(): ActivityEntry[] {
  if (cache) return cache;
  try {
    const raw = window.localStorage.getItem(KEY);
    cache = raw ? (JSON.parse(raw) as ActivityEntry[]) : [];
  } catch {
    cache = [];
  }
  return cache;
}

function write(next: ActivityEntry[]) {
  cache = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // storage full or blocked: keep the in-memory copy
  }
  listeners.forEach((l) => l());
}

export function logActivity(action: string, target: string) {
  if (typeof window === "undefined") return;
  const entries = read();
  const last = entries[0];
  // Collapse immediate repeats (e.g. clicking the same node twice).
  if (last && last.action === action && last.target === target && Date.now() - Date.parse(last.at) < 5000) return;
  write([{ at: new Date().toISOString(), action, target }, ...entries].slice(0, LIMIT));
}

export function clearActivity() {
  write([]);
}

export function useActivity() {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    read,
    () => EMPTY,
  );
}

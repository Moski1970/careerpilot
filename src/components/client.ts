"use client";

import { useEffect, useState } from "react";

const PASS_KEY = "cp_passcode";

export function getPasscode(): string {
  if (typeof window === "undefined") return "";
  return localStorage.getItem(PASS_KEY) ?? "";
}
export function setPasscode(v: string) {
  localStorage.setItem(PASS_KEY, v);
}

export class NeedsPasscode extends Error {}

export async function api<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(path, {
    method: "POST",
    headers: { "content-type": "application/json", "x-cp-passcode": getPasscode() },
    body: JSON.stringify(body),
  });
  if (res.status === 401) throw new NeedsPasscode("Please enter the tester passcode.");
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Something went wrong. Please try again.");
  return data as T;
}

export async function streamChat(path: string, body: unknown, onText: (all: string) => void): Promise<string> {
  const res = await fetch(path, {
    method: "POST",
    headers: { "content-type": "application/json", "x-cp-passcode": getPasscode() },
    body: JSON.stringify(body),
  });
  if (res.status === 401) throw new NeedsPasscode("Please enter the tester passcode.");
  if (!res.ok || !res.body) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error ?? "Something went wrong. Please try again.");
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let all = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    all += decoder.decode(value, { stream: true });
    onText(all);
  }
  return all;
}

// State saved on this device only.
export function useStored<T>(key: string, initial: T): [T, (v: T | ((prev: T) => T)) => void, boolean] {
  const [value, setValue] = useState<T>(initial);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(key);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reading device storage after mount
      if (raw) setValue(JSON.parse(raw));
    } catch {}
    setLoaded(true);
  }, [key]);
  useEffect(() => {
    if (loaded) localStorage.setItem(key, JSON.stringify(value));
  }, [key, value, loaded]);
  return [value, setValue, loaded];
}

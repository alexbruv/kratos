import { useSyncExternalStore } from "react";

const TOKEN_KEY = "kratos:token";
const listeners = new Set<() => void>();
let memoryToken: string | null = null; // for browsers that block storage

function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY) ?? memoryToken;
  } catch {
    return memoryToken;
  }
}

function setToken(token: string | null): void {
  memoryToken = token;
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Storage blocked: stays unlocked until the page closes.
  }
  listeners.forEach((l) => l());
}

export const lockDevice = () => setToken(null);

export function useUnlocked(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      listeners.add(onChange);
      addEventListener("storage", onChange); // locking one tab locks the rest
      return () => {
        listeners.delete(onChange);
        removeEventListener("storage", onChange);
      };
    },
    () => getToken() !== null,
  );
}

/** fetch for the data endpoints. If the server no longer accepts this device, it locks. */
export async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const token = getToken();
  const headers = new Headers(init.headers);
  if (token) headers.set("authorization", `Bearer ${token}`);
  const res = await fetch(path, { ...init, headers });
  // Only if it's still the token that was refused: the PIN may have been changed mid-request.
  if (res.status === 401 && token && token === getToken()) setToken(null);
  return res;
}

/** undefined when the server can't be reached. */
export async function fetchPinSet(): Promise<boolean | undefined> {
  try {
    const res = await fetch("/api/auth", { cache: "no-store" });
    const body = (await res.json()) as { pinSet?: unknown };
    return typeof body.pinSet === "boolean" ? body.pinSet : undefined;
  } catch {
    return undefined;
  }
}

function waitText(seconds: number): string {
  if (seconds < 60) return `${seconds} seconds`;
  const minutes = Math.ceil(seconds / 60);
  if (minutes < 60) return minutes === 1 ? "1 minute" : `${minutes} minutes`;
  const hours = Math.ceil(minutes / 60);
  return hours === 1 ? "1 hour" : `${hours} hours`;
}

/** Sends a PIN and, if accepted, unlocks this device. Returns what to tell the user otherwise. */
export async function submitPin(
  body: { action: "setup" | "unlock"; pin: string } | { action: "change"; pin: string; newPin: string },
): Promise<string | null> {
  try {
    const token = getToken();
    const res = await fetch("/api/auth", {
      method: "POST",
      headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(body),
    });
    const reply = (await res.json()) as { token?: string; error?: string; waitSeconds?: number; triesLeft?: number };
    if (res.ok && reply.token) {
      setToken(reply.token);
      return null;
    }
    if (res.status === 429) return `Too many wrong tries. Wait ${waitText(reply.waitSeconds ?? 60)}.`;
    if (res.status === 403) return `Wrong PIN. ${reply.triesLeft === 1 ? "1 try" : `${reply.triesLeft} tries`} left.`;
    if (res.status === 409) {
      return body.action === "setup"
        ? "A PIN has already been chosen on another device. Reload and enter that one."
        : "The PIN is fixed in your Netlify settings. Change KRATOS_PIN there.";
    }
    if (res.status === 401) {
      setToken(null);
      return "This device has been locked.";
    }
    return "Something went wrong. Try again.";
  } catch {
    return "Can’t reach Kratos. Check your connection and try again.";
  }
}

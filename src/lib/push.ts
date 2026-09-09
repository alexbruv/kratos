/** Generated once via `npx web-push generate-vapid-keys` — safe to keep in source, unlike its
 * private-key counterpart (which lives only in the `VAPID_PRIVATE_KEY` Netlify env var). */
export const VAPID_PUBLIC_KEY =
  "BF-TuU7YBX7qEMcG__XW5H-4LLr2dbAwmZYHomflWqsswPnZu-S9jbhrQNGG9gBsvG8AVeRo3OU5VvPAEssWTJ8";

/** PushManager.subscribe wants the VAPID key as a raw byte array, not the base64url string it's
 * distributed as. */
export function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

export function isPushSupported(): boolean {
  return (
    typeof navigator !== "undefined" &&
    "serviceWorker" in navigator &&
    typeof window !== "undefined" &&
    "PushManager" in window
  );
}

/** Serializable shape actually sent to the server — `PushSubscription.toJSON()` narrows the
 * standard type down to this. */
export interface SerializedPushSubscription {
  endpoint: string;
  keys?: { p256dh?: string; auth?: string };
}

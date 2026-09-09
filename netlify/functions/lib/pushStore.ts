import { getStore } from "@netlify/blobs";

const STORE_NAME = "kratos-push-subscriptions";
const KEY = "subscriptions";

export interface StoredPushSubscription {
  endpoint: string;
  keys: { p256dh: string; auth: string };
  timeZone: string; // IANA name, e.g. "Europe/London" — captured client-side at subscribe time
  reminderTime: string; // "HH:mm", local to timeZone
  lastSentDate?: string; // "YYYY-MM-DD" local to timeZone — dedup guard, one send per local day
}

export async function getSubscriptions(): Promise<StoredPushSubscription[]> {
  const store = getStore(STORE_NAME);
  const data = await store.get(KEY, { type: "json" });
  return Array.isArray(data) ? (data as StoredPushSubscription[]) : [];
}

export async function saveSubscriptions(subs: StoredPushSubscription[]): Promise<void> {
  const store = getStore(STORE_NAME);
  await store.setJSON(KEY, subs);
}

/** Insert or, keyed by endpoint (a subscription is re-issued with a new endpoint if the browser
 * ever rotates it, but reuses the same one across ordinary updates), replace. */
export async function upsertSubscription(sub: StoredPushSubscription): Promise<void> {
  const subs = await getSubscriptions();
  const idx = subs.findIndex((s) => s.endpoint === sub.endpoint);
  if (idx === -1) subs.push(sub);
  else subs[idx] = { ...subs[idx], ...sub };
  await saveSubscriptions(subs);
}

export async function removeSubscription(endpoint: string): Promise<void> {
  const subs = await getSubscriptions();
  await saveSubscriptions(subs.filter((s) => s.endpoint !== endpoint));
}

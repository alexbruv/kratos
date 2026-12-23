import { getStore } from "@netlify/blobs";
import webpush from "web-push";
import { trainedDates } from "../../src/lib/planLog";
import { localTimeAndDate, shouldSendPushReminder } from "../../src/lib/reminders";
import { VAPID_PUBLIC_KEY } from "../../src/lib/push";
import { getSubscriptions, saveSubscriptions } from "./lib/pushStore";
import type { StoredPushSubscription } from "./lib/pushStore";

const STATE_STORE = "kratos-state";
// Must match SYNC_ID in src/lib/sync.ts — duplicated (rather than imported) so this function
// only depends on the pure, Node-safe parts of that module's neighbor, not its browser-oriented
// fetch() calls.
const STATE_KEY = "2c77f99b-87ff-4eaa-90e6-6afc5b5d4847";

/** Only VAPID_PRIVATE_KEY needs to be a server secret — the public half is the same non-secret
 * constant the client subscribes with, so it's imported rather than duplicated as an env var. */
function configureWebPush(): boolean {
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!privateKey) return false;
  webpush.setVapidDetails(process.env.VAPID_SUBJECT ?? "mailto:kratos-app@example.com", VAPID_PUBLIC_KEY, privateKey);
  return true;
}

/** Scheduled function (see `config.schedule` below) — the only piece of this feature that runs
 * without a browser open, which is the entire point: it's what lets a reminder reach a phone
 * with the app fully closed. Ticks periodically, and for every registered device checks whether
 * that device's local clock has passed its chosen reminder time with today still unlogged. */
export default async () => {
  if (!configureWebPush()) {
    console.error("send-reminders: VAPID_PRIVATE_KEY not configured, skipping.");
    return new Response("VAPID not configured", { status: 200 });
  }

  const stateStore = getStore(STATE_STORE);
  const state = (await stateStore.get(STATE_KEY, { type: "json" })) as {
    checkIns?: { date: string }[];
    plan?: unknown;
  } | null;
  const checkInDates = trainedDates(state ?? {});

  const subscriptions = await getSubscriptions();
  if (subscriptions.length === 0) return new Response("no subscriptions", { status: 200 });

  const now = new Date();
  const updated: StoredPushSubscription[] = [];
  let sent = 0;

  for (const sub of subscriptions) {
    const { time, date } = localTimeAndDate(now, sub.timeZone);
    const due = shouldSendPushReminder({
      nowTime: time,
      reminderTime: sub.reminderTime,
      today: date,
      isTodayDone: checkInDates.has(date),
      lastSentDate: sub.lastSentDate,
    });

    if (!due) {
      updated.push(sub);
      continue;
    }

    try {
      await webpush.sendNotification(
        { endpoint: sub.endpoint, keys: sub.keys },
        JSON.stringify({ title: "Kratos", body: "No session logged yet today. One is enough to keep your streak going." }),
      );
      updated.push({ ...sub, lastSentDate: date });
      sent++;
    } catch (err) {
      const statusCode = (err as { statusCode?: number }).statusCode;
      if (statusCode === 404 || statusCode === 410) {
        continue; // expired or revoked on the browser's end — drop it rather than retrying forever
      }
      updated.push(sub); // transient failure — keep it, try again next tick
    }
  }

  await saveSubscriptions(updated);
  return new Response(`sent ${sent} reminder(s)`, { status: 200 });
};

export const config = {
  schedule: "*/10 * * * *",
};

import { beforeEach, describe, expect, it, vi } from "vitest";

const stores = new Map<string, Map<string, unknown>>();

vi.mock("@netlify/blobs", () => ({
  getStore: (name: string) => {
    if (!stores.has(name)) stores.set(name, new Map());
    const store = stores.get(name)!;
    return {
      get: async (key: string) => (store.has(key) ? store.get(key) : null),
      setJSON: async (key: string, value: unknown) => {
        store.set(key, value);
      },
    };
  },
}));

const { sendNotification, setVapidDetails } = vi.hoisted(() => ({
  sendNotification: vi.fn(),
  setVapidDetails: vi.fn(),
}));
vi.mock("web-push", () => ({
  default: { sendNotification, setVapidDetails },
}));

import handler from "../send-reminders.mts";
import { getSubscriptions, upsertSubscription } from "../lib/pushStore";

const STATE_STORE = "kratos-state";
const STATE_KEY = "2c77f99b-87ff-4eaa-90e6-6afc5b5d4847";

const SUB = {
  endpoint: "https://fcm.googleapis.com/fcm/send/abc123",
  keys: { p256dh: "p256dh-key", auth: "auth-key" },
  timeZone: "UTC",
  reminderTime: "20:00",
};

function setState(checkIns: { date: string }[]) {
  const store = stores.get(STATE_STORE) ?? new Map();
  store.set(STATE_KEY, { checkIns });
  stores.set(STATE_STORE, store);
}

describe("send-reminders scheduled function", () => {
  beforeEach(() => {
    stores.clear();
    sendNotification.mockReset();
    setVapidDetails.mockReset();
    process.env.VAPID_PRIVATE_KEY = "test-private-key";
    vi.useRealTimers();
  });

  it("sends to a due subscription and records lastSentDate", async () => {
    vi.setSystemTime(new Date("2026-09-09T20:05:00Z")); // UTC 20:05, past the 20:00 reminder
    setState([]);
    await upsertSubscription(SUB);
    sendNotification.mockResolvedValue(undefined);

    const res = await handler();
    expect(res.status).toBe(200);
    expect(sendNotification).toHaveBeenCalledTimes(1);

    const subs = await getSubscriptions();
    expect(subs[0].lastSentDate).toBe("2026-09-09");
  });

  it("does not send when a plan session is ticked today, and does once it is un-ticked", async () => {
    vi.setSystemTime(new Date("2026-09-09T20:05:00Z"));
    await upsertSubscription(SUB);
    sendNotification.mockResolvedValue(undefined);
    const store = new Map<string, unknown>();
    stores.set(STATE_STORE, store);

    store.set(STATE_KEY, { checkIns: [], plan: { "day-2026-09-09": { "done.2": [true, 1] } } });
    await handler();
    expect(sendNotification).not.toHaveBeenCalled();

    store.set(STATE_KEY, { checkIns: [], plan: { "day-2026-09-09": { "done.2": [false, 2] } } });
    await handler();
    expect(sendNotification).toHaveBeenCalledTimes(1);
  });

  it("does not send when today is already checked in", async () => {
    vi.setSystemTime(new Date("2026-09-09T20:05:00Z"));
    setState([{ date: "2026-09-09" }]);
    await upsertSubscription(SUB);

    await handler();
    expect(sendNotification).not.toHaveBeenCalled();
  });

  it("does not send before the configured local time", async () => {
    vi.setSystemTime(new Date("2026-09-09T19:00:00Z"));
    setState([]);
    await upsertSubscription(SUB);

    await handler();
    expect(sendNotification).not.toHaveBeenCalled();
  });

  it("does not send twice for the same local day", async () => {
    vi.setSystemTime(new Date("2026-09-09T20:05:00Z"));
    setState([]);
    await upsertSubscription({ ...SUB, lastSentDate: "2026-09-09" });

    await handler();
    expect(sendNotification).not.toHaveBeenCalled();
  });

  it("converts a subscription's own time zone rather than using UTC directly", async () => {
    // 2026-09-09T23:30:00Z is 2026-09-09 19:30 in New York — before a 20:00 local reminder.
    vi.setSystemTime(new Date("2026-09-09T23:30:00Z"));
    setState([]);
    await upsertSubscription({ ...SUB, timeZone: "America/New_York" });

    await handler();
    expect(sendNotification).not.toHaveBeenCalled();
  });

  it("drops a subscription the push service reports as expired", async () => {
    vi.setSystemTime(new Date("2026-09-09T20:05:00Z"));
    setState([]);
    await upsertSubscription(SUB);
    sendNotification.mockRejectedValue(Object.assign(new Error("gone"), { statusCode: 410 }));

    await handler();
    expect(await getSubscriptions()).toEqual([]);
  });

  it("keeps a subscription after a transient send failure, to retry next tick", async () => {
    vi.setSystemTime(new Date("2026-09-09T20:05:00Z"));
    setState([]);
    await upsertSubscription(SUB);
    sendNotification.mockRejectedValue(new Error("network blip"));

    await handler();
    const subs = await getSubscriptions();
    expect(subs).toHaveLength(1);
    expect(subs[0].lastSentDate).toBeUndefined();
  });

  it("returns early when VAPID_PRIVATE_KEY isn't configured, without touching subscriptions", async () => {
    delete process.env.VAPID_PRIVATE_KEY;
    vi.setSystemTime(new Date("2026-09-09T20:05:00Z"));
    setState([]);
    await upsertSubscription(SUB);

    await handler();
    expect(sendNotification).not.toHaveBeenCalled();
    expect(await getSubscriptions()).toEqual([SUB]);
  });
});

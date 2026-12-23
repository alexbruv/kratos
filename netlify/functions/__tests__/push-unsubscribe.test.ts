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

// The PIN has its own tests (auth.test.ts), which also cover this endpoint refusing without one.
vi.mock("../lib/auth", async (original) => ({
  ...(await original<typeof import("../lib/auth")>()),
  requirePin: (handler: unknown) => handler,
}));

import handler from "../push-unsubscribe.mts";
import { upsertSubscription } from "../lib/pushStore";

const SUB = {
  endpoint: "https://fcm.googleapis.com/fcm/send/abc123",
  keys: { p256dh: "p256dh-key", auth: "auth-key" },
  timeZone: "Europe/London",
  reminderTime: "20:00",
};

function req(body: unknown, method = "POST"): Request {
  return new Request("http://x/api/push-unsubscribe", {
    method,
    headers: { "content-type": "application/json" },
    body: method === "POST" ? JSON.stringify(body) : undefined,
  });
}

describe("push-unsubscribe function", () => {
  beforeEach(() => stores.clear());

  it("removes a stored subscription by endpoint", async () => {
    await upsertSubscription(SUB);
    const res = await handler(req({ endpoint: SUB.endpoint }));
    expect(res.status).toBe(200);

    const store = stores.get("kratos-push-subscriptions");
    expect(store?.get("subscriptions")).toEqual([]);
  });

  it("is a no-op for an endpoint that was never registered", async () => {
    const res = await handler(req({ endpoint: "https://never-registered.example/x" }));
    expect(res.status).toBe(200);
  });

  it("rejects a non-POST method", async () => {
    const res = await handler(req({ endpoint: SUB.endpoint }, "GET"));
    expect(res.status).toBe(405);
  });

  it("rejects a missing endpoint", async () => {
    const res = await handler(req({}));
    expect(res.status).toBe(400);
  });

  it("only removes the matching subscription, leaving others intact", async () => {
    const other = { ...SUB, endpoint: "https://fcm.googleapis.com/fcm/send/other" };
    await upsertSubscription(SUB);
    await upsertSubscription(other);

    await handler(req({ endpoint: SUB.endpoint }));

    const store = stores.get("kratos-push-subscriptions");
    const saved = store?.get("subscriptions") as { endpoint: string }[];
    expect(saved).toEqual([other]);
  });
});

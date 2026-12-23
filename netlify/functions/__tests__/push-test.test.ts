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

// The PIN has its own tests (auth.test.ts), which also cover this endpoint refusing without one.
vi.mock("../lib/auth", async (original) => ({
  ...(await original<typeof import("../lib/auth")>()),
  requirePin: (handler: unknown) => handler,
}));

import handler from "../push-test.mts";
import { upsertSubscription } from "../lib/pushStore";

const SUB = {
  endpoint: "https://fcm.googleapis.com/fcm/send/abc123",
  keys: { p256dh: "p256dh-key", auth: "auth-key" },
  timeZone: "Europe/London",
  reminderTime: "20:00",
};

function req(body: unknown, method = "POST"): Request {
  return new Request("http://x/api/push-test", {
    method,
    headers: { "content-type": "application/json" },
    body: method === "POST" ? JSON.stringify(body) : undefined,
  });
}

describe("push-test function", () => {
  beforeEach(() => {
    stores.clear();
    sendNotification.mockReset();
    setVapidDetails.mockReset();
    process.env.VAPID_PRIVATE_KEY = "test-private-key";
  });

  it("sends a real push to the registered subscription", async () => {
    await upsertSubscription(SUB);
    sendNotification.mockResolvedValue(undefined);

    const res = await handler(req({ endpoint: SUB.endpoint }));

    expect(res.status).toBe(200);
    expect(sendNotification).toHaveBeenCalledWith(
      { endpoint: SUB.endpoint, keys: SUB.keys },
      expect.any(String),
    );
  });

  it("returns 500 when VAPID_PRIVATE_KEY isn't configured", async () => {
    delete process.env.VAPID_PRIVATE_KEY;

    const res = await handler(req({ endpoint: SUB.endpoint }));
    expect(res.status).toBe(500);
  });

  it("returns 404 for an endpoint with no registered subscription", async () => {
    const res = await handler(req({ endpoint: "https://never-registered.example/x" }));
    expect(res.status).toBe(404);
  });

  it("rejects a non-POST method", async () => {
    const res = await handler(req({ endpoint: SUB.endpoint }, "GET"));
    expect(res.status).toBe(405);
  });

  it("drops the subscription and returns 410 when the push service reports it expired", async () => {
    await upsertSubscription(SUB);
    sendNotification.mockRejectedValue(Object.assign(new Error("gone"), { statusCode: 410 }));

    const res = await handler(req({ endpoint: SUB.endpoint }));
    expect(res.status).toBe(410);

    const store = stores.get("kratos-push-subscriptions");
    expect(store?.get("subscriptions")).toEqual([]);
  });
});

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

import handler from "../push-subscribe.mts";

function req(body: unknown, method = "POST"): Request {
  return new Request("http://x/api/push-subscribe", {
    method,
    headers: { "content-type": "application/json" },
    body: method === "POST" ? JSON.stringify(body) : undefined,
  });
}

const VALID_BODY = {
  subscription: {
    endpoint: "https://fcm.googleapis.com/fcm/send/abc123",
    keys: { p256dh: "p256dh-key", auth: "auth-key" },
  },
  timeZone: "Europe/London",
  reminderTime: "20:00",
};

describe("push-subscribe function", () => {
  beforeEach(() => stores.clear());

  it("stores a valid subscription", async () => {
    const res = await handler(req(VALID_BODY));
    expect(res.status).toBe(200);

    const store = stores.get("kratos-push-subscriptions");
    const saved = store?.get("subscriptions") as unknown[];
    expect(saved).toHaveLength(1);
  });

  it("rejects a non-POST method", async () => {
    const res = await handler(req(VALID_BODY, "GET"));
    expect(res.status).toBe(405);
  });

  it("rejects invalid json", async () => {
    const res = await handler(
      new Request("http://x/api/push-subscribe", { method: "POST", body: "not json" }),
    );
    expect(res.status).toBe(400);
  });

  it("rejects a subscription missing keys", async () => {
    const res = await handler(
      req({ ...VALID_BODY, subscription: { endpoint: VALID_BODY.subscription.endpoint } }),
    );
    expect(res.status).toBe(400);
  });

  it("rejects a non-https endpoint", async () => {
    const res = await handler(
      req({
        ...VALID_BODY,
        subscription: { ...VALID_BODY.subscription, endpoint: "http://insecure.example/x" },
      }),
    );
    expect(res.status).toBe(400);
  });

  it("rejects an invalid reminderTime", async () => {
    const res = await handler(req({ ...VALID_BODY, reminderTime: "8pm" }));
    expect(res.status).toBe(400);
  });

  it("rejects a missing timeZone", async () => {
    const { timeZone: _timeZone, ...rest } = VALID_BODY;
    const res = await handler(req(rest));
    expect(res.status).toBe(400);
  });

  it("upserts by endpoint rather than duplicating", async () => {
    await handler(req(VALID_BODY));
    await handler(req({ ...VALID_BODY, reminderTime: "21:00" }));

    const store = stores.get("kratos-push-subscriptions");
    const saved = store?.get("subscriptions") as { reminderTime: string }[];
    expect(saved).toHaveLength(1);
    expect(saved[0].reminderTime).toBe("21:00");
  });
});

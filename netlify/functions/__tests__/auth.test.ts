// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const stores = new Map<string, Map<string, { value: unknown; etag: string }>>();
let version = 0;

// Behaves like the real store for conditional writes, which the attempt limit depends on.
vi.mock("@netlify/blobs", () => ({
  getStore: (arg: string | { name: string }) => {
    const name = typeof arg === "string" ? arg : arg.name;
    if (!stores.has(name)) stores.set(name, new Map());
    const store = stores.get(name)!;
    return {
      get: async (key: string) => structuredClone(store.get(key)?.value ?? null),
      getWithMetadata: async (key: string) => {
        const entry = store.get(key);
        return entry ? { data: structuredClone(entry.value), etag: entry.etag, metadata: {} } : null;
      },
      setJSON: async (key: string, value: unknown, o: { onlyIfNew?: boolean; onlyIfMatch?: string } = {}) => {
        const entry = store.get(key);
        if (o.onlyIfNew && entry) return { modified: false };
        if (o.onlyIfMatch && entry?.etag !== o.onlyIfMatch) return { modified: false };
        store.set(key, { value: structuredClone(value), etag: `v${++version}` });
        return { modified: true };
      },
    };
  },
}));

import auth from "../auth.mts";
import pushSubscribe from "../push-subscribe.mts";
import pushTest from "../push-test.mts";
import pushUnsubscribe from "../push-unsubscribe.mts";
import sync from "../sync.mts";

async function post(body: unknown, token?: string) {
  const res = await auth(
    new Request("http://x/api/auth", {
      method: "POST",
      headers: token ? { authorization: `Bearer ${token}` } : {},
      body: JSON.stringify(body),
    }),
  );
  return { status: res.status, ...((await res.json()) as { token?: string; waitSeconds?: number; triesLeft?: number }) };
}

const setup = async (pin = "1234") => (await post({ action: "setup", pin })).token!;
const unlock = (pin: string) => post({ action: "unlock", pin });
const read = async (token?: string) =>
  (await sync(new Request("http://x/api/sync?deviceId=abcdefgh-1234", { headers: token ? { authorization: `Bearer ${token}` } : {} }))).status;

beforeEach(() => {
  stores.clear();
  vi.useFakeTimers({ toFake: ["Date"] });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe("PIN", () => {
  it("refuses every data endpoint without a token, before and after a PIN is chosen", async () => {
    const endpoints = [sync, pushSubscribe, pushUnsubscribe, pushTest];
    const statuses = () =>
      Promise.all(endpoints.map(async (h) => (await h(new Request("http://x/", { method: "POST", body: "{}" }))).status));
    expect(await statuses()).toEqual([401, 401, 401, 401]);
    await setup();
    expect(await statuses()).toEqual([401, 401, 401, 401]);
    expect(await read("made-up")).toBe(401);
  });

  it("opens data to a device that set or entered the PIN", async () => {
    expect(await read(await setup())).toBe(404); // allowed through; nothing stored yet
    expect(await read((await unlock("1234")).token)).toBe(404);
  });

  it("can only be chosen once, even by two devices at the same moment", async () => {
    const results = await Promise.all([post({ action: "setup", pin: "1111" }), post({ action: "setup", pin: "2222" })]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
  });

  it("rejects anything that isn't 4 digits", async () => {
    for (const pin of ["123", "12345", "abcd", 1234, undefined]) {
      expect((await post({ action: "setup", pin })).status).toBe(400);
    }
  });

  it("never stores the PIN itself", async () => {
    await setup("4821");
    expect(JSON.stringify([...stores.get("kratos-auth")!.values()])).not.toContain('"4821"');
  });

  it("locks after five wrong tries, refuses even the right PIN meanwhile, then waits longer each time", async () => {
    await setup();
    for (let left = 4; left > 0; left--) expect(await unlock("0000")).toMatchObject({ status: 403, triesLeft: left });
    expect(await unlock("0000")).toMatchObject({ status: 429, waitSeconds: 60 });
    expect((await unlock("1234")).status).toBe(429);
    vi.setSystemTime(Date.now() + 61_000);
    expect(await unlock("0000")).toMatchObject({ status: 429, waitSeconds: 300 });
    vi.setSystemTime(Date.now() + 301_000);
    expect((await unlock("1234")).status).toBe(200);
    expect(await unlock("0000")).toMatchObject({ status: 403, triesLeft: 4 });
  });

  it("does not let a burst of parallel guesses past the limit", async () => {
    await setup("0150");
    const guesses = Array.from({ length: 200 }, (_, i) => unlock(String(i).padStart(4, "0")));
    const results = await Promise.all(guesses);
    expect(results.filter((r) => r.status === 403).length).toBeLessThanOrEqual(4);
    expect(results.some((r) => r.status === 200)).toBe(false);
  });

  it("changing it needs both an unlocked device and the current PIN, and signs other devices out", async () => {
    const old = await setup();
    expect((await post({ action: "change", pin: "1234", newPin: "9999" })).status).toBe(401);
    expect((await post({ action: "change", pin: "0000", newPin: "9999" }, old)).status).toBe(403);
    const changed = await post({ action: "change", pin: "1234", newPin: "9999" }, old);
    expect(await read(old)).toBe(401);
    expect(await read(changed.token)).toBe(404);
    expect((await unlock("9999")).status).toBe(200);
  });

  it("lets KRATOS_PIN override a forgotten PIN, or be the only one", async () => {
    const old = await setup();
    vi.stubEnv("KRATOS_PIN", "7777");
    expect(await read(old)).toBe(401);
    expect((await unlock("1234")).status).toBe(403);
    expect(await read((await unlock("7777")).token)).toBe(404);
    stores.clear();
    expect((await post({ action: "setup", pin: "1111" })).status).toBe(409);
    expect((await unlock("7777")).status).toBe(200);
  });
});

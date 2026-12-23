import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { getStore } from "@netlify/blobs";

/**
 * One PIN guards every /api endpoint that touches data. A 4-digit PIN has only 10,000 values, so
 * what actually protects it is the attempt limit below; the PIN is only ever checked here, never
 * in the browser. Unlocking hands the device a long random-looking token it keeps from then on.
 */
const PIN_KEY = "pin";
const ATTEMPTS_KEY = "attempts";

/** Wrong guesses allowed before the first wait, then how long each further one costs. */
export const FREE_ATTEMPTS = 5;
const LOCK_MINUTES = [1, 5, 15, 60, 360];

interface PinRecord {
  salt: string;
  hash: string;
  secret: string; // signs device tokens; replaced with the PIN, which signs every device out
}

interface Attempts {
  failures: number;
  lockedUntil: number; // epoch ms
}

// Strong consistency: a lockout or a changed PIN has to be seen by the very next request.
const store = () => getStore({ name: "kratos-auth", consistency: "strong" });

export function isPin(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}$/.test(value);
}

/** Optional override in Netlify's settings: the way back in if the PIN is forgotten. */
function pinFromEnv(): string | null {
  return isPin(process.env.KRATOS_PIN) ? process.env.KRATOS_PIN : null;
}

export const isPinFixed = () => pinFromEnv() !== null;

const sameText = (a: string, b: string) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

const hashPin = (pin: string, salt: string) => scryptSync(pin, salt, 32).toString("hex");

function newRecord(pin: string): PinRecord {
  const salt = randomBytes(16).toString("hex");
  return { salt, hash: hashPin(pin, salt), secret: randomBytes(32).toString("hex") };
}

async function readRecord(): Promise<PinRecord | null> {
  const saved = (await store().get(PIN_KEY, { type: "json" })) as PinRecord | null;
  const fixed = pinFromEnv();
  if (saved || !fixed) return saved;
  // A PIN set only in Netlify's settings still needs a stored secret to sign tokens with.
  await store().setJSON(PIN_KEY, newRecord(fixed), { onlyIfNew: true });
  return (await store().get(PIN_KEY, { type: "json" })) as PinRecord | null;
}

export async function isPinSet(): Promise<boolean> {
  return (await readRecord()) !== null;
}

function tokenFor(record: PinRecord): string {
  // Tied to the PIN in force, so changing it either way invalidates every existing token.
  return createHmac("sha256", record.secret).update(pinFromEnv() ?? record.hash).digest("hex");
}

export async function isAuthorized(req: Request): Promise<boolean> {
  const token = /^Bearer (.+)$/.exec(req.headers.get("authorization") ?? "")?.[1];
  if (!token) return false;
  const record = await readRecord();
  return record !== null && sameText(token, tokenFor(record));
}

/** First PIN on a fresh site. Returns null if one already exists, even if two arrive at once. */
export async function createPin(pin: string): Promise<string | null> {
  if (isPinFixed()) return null;
  const record = newRecord(pin);
  const { modified } = await store().setJSON(PIN_KEY, record, { onlyIfNew: true });
  return modified ? tokenFor(record) : null;
}

/** Caller must have checked the current PIN. */
export async function replacePin(pin: string): Promise<string> {
  const record = newRecord(pin);
  await store().setJSON(PIN_KEY, record);
  return tokenFor(record);
}

export function lockMinutes(failures: number): number {
  if (failures < FREE_ATTEMPTS) return 0;
  return LOCK_MINUTES[Math.min(failures - FREE_ATTEMPTS, LOCK_MINUTES.length - 1)];
}

/**
 * Counts an attempt as failed *before* the PIN is looked at, using a write that only succeeds if
 * nobody else changed the count meanwhile. Otherwise a burst of parallel requests could all read
 * "0 failures" and get thousands of guesses for the price of one.
 */
async function reserveAttempt(now: number): Promise<Attempts | { waitSeconds: number }> {
  for (let i = 0; i < 4; i++) {
    const saved = await store().getWithMetadata(ATTEMPTS_KEY, { type: "json" });
    const current = (saved?.data ?? { failures: 0, lockedUntil: 0 }) as Attempts;
    if (current.lockedUntil > now) return { waitSeconds: Math.ceil((current.lockedUntil - now) / 1000) };
    const failures = current.failures + 1;
    const next = { failures, lockedUntil: now + lockMinutes(failures) * 60_000 };
    const { modified } = await store().setJSON(
      ATTEMPTS_KEY,
      next,
      saved?.etag ? { onlyIfMatch: saved.etag } : { onlyIfNew: true },
    );
    if (modified) return next;
  }
  return { waitSeconds: 5 };
}

export type PinCheck = { ok: true; token: string } | { ok: false; waitSeconds: number; triesLeft: number };

export async function checkPin(pin: string, now: number = Date.now()): Promise<PinCheck> {
  const record = await readRecord();
  if (!record) return { ok: false, waitSeconds: 0, triesLeft: FREE_ATTEMPTS };
  const attempt = await reserveAttempt(now);
  if ("waitSeconds" in attempt) return { ok: false, waitSeconds: attempt.waitSeconds, triesLeft: 0 };

  const fixed = pinFromEnv();
  const matches = fixed ? sameText(pin, fixed) : sameText(hashPin(pin, record.salt), record.hash);
  if (!matches) {
    return {
      ok: false,
      waitSeconds: lockMinutes(attempt.failures) * 60,
      triesLeft: Math.max(0, FREE_ATTEMPTS - attempt.failures),
    };
  }
  await store().setJSON(ATTEMPTS_KEY, { failures: 0, lockedUntil: 0 });
  return { ok: true, token: tokenFor(record) };
}

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
}

/** Wraps an endpoint so it only runs for an unlocked device. Closed until a PIN has been chosen. */
export function requirePin(handler: (req: Request) => Promise<Response>) {
  return async (req: Request): Promise<Response> =>
    (await isAuthorized(req)) ? handler(req) : jsonResponse({ error: "locked" }, 401);
}

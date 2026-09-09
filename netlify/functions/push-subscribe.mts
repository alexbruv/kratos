import { isValidReminderTime } from "../../src/lib/reminders";
import { upsertSubscription } from "./lib/pushStore";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function isValidBody(body: unknown): body is {
  subscription: { endpoint: string; keys: { p256dh: string; auth: string } };
  timeZone: string;
  reminderTime: string;
} {
  if (typeof body !== "object" || body === null) return false;
  const b = body as Record<string, unknown>;
  const sub = b.subscription as Record<string, unknown> | undefined;
  const keys = sub?.keys as Record<string, unknown> | undefined;
  return (
    typeof sub?.endpoint === "string" &&
    sub.endpoint.startsWith("https://") &&
    typeof keys?.p256dh === "string" &&
    typeof keys?.auth === "string" &&
    typeof b.timeZone === "string" &&
    b.timeZone.length > 0 &&
    b.timeZone.length < 100 &&
    typeof b.reminderTime === "string" &&
    isValidReminderTime(b.reminderTime)
  );
}

export default async (req: Request) => {
  if (req.method !== "POST") return jsonResponse({ error: "method not allowed" }, 405);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: "invalid json" }, 400);
  }

  if (!isValidBody(body)) {
    return jsonResponse({ error: "invalid subscription shape" }, 400);
  }

  await upsertSubscription({
    endpoint: body.subscription.endpoint,
    keys: { p256dh: body.subscription.keys.p256dh, auth: body.subscription.keys.auth },
    timeZone: body.timeZone,
    reminderTime: body.reminderTime,
  });

  return jsonResponse({ ok: true });
};

export const config = {
  path: "/api/push-subscribe",
};

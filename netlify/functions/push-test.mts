import webpush from "web-push";
import { VAPID_PUBLIC_KEY } from "../../src/lib/push";
import { getSubscriptions, removeSubscription } from "./lib/pushStore";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

/** Only VAPID_PRIVATE_KEY needs to be a server secret — the public half is the same non-secret
 * constant the client subscribes with, so it's imported rather than duplicated as an env var. */
function configureWebPush(): boolean {
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!privateKey) return false;
  webpush.setVapidDetails(process.env.VAPID_SUBJECT ?? "mailto:kratos-app@example.com", VAPID_PUBLIC_KEY, privateKey);
  return true;
}

/** Sends one push immediately to a single device — backs the Settings "send test notification"
 * button with a real round trip through the push pipeline, not just a local preview. */
export default async (req: Request) => {
  if (req.method !== "POST") return jsonResponse({ error: "method not allowed" }, 405);

  if (!configureWebPush()) {
    return jsonResponse({ error: "VAPID keys not configured on the server" }, 500);
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: "invalid json" }, 400);
  }

  const endpoint = (body as { endpoint?: unknown } | null)?.endpoint;
  if (typeof endpoint !== "string" || !endpoint) {
    return jsonResponse({ error: "missing endpoint" }, 400);
  }

  const subscriptions = await getSubscriptions();
  const sub = subscriptions.find((s) => s.endpoint === endpoint);
  if (!sub) return jsonResponse({ error: "no subscription registered for this device yet" }, 404);

  try {
    await webpush.sendNotification(
      { endpoint: sub.endpoint, keys: sub.keys },
      JSON.stringify({ title: "Kratos", body: "This is what your daily reminder will look like." }),
    );
    return jsonResponse({ ok: true });
  } catch (err) {
    const statusCode = (err as { statusCode?: number }).statusCode;
    if (statusCode === 404 || statusCode === 410) {
      await removeSubscription(sub.endpoint);
      return jsonResponse({ error: "subscription expired — please re-enable reminders" }, 410);
    }
    return jsonResponse({ error: "push send failed" }, 502);
  }
};

export const config = {
  path: "/api/push-test",
};

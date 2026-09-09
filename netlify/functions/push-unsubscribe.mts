import { removeSubscription } from "./lib/pushStore";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

export default async (req: Request) => {
  if (req.method !== "POST") return jsonResponse({ error: "method not allowed" }, 405);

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

  await removeSubscription(endpoint);
  return jsonResponse({ ok: true });
};

export const config = {
  path: "/api/push-unsubscribe",
};

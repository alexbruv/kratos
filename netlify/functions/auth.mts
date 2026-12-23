import {
  checkPin,
  createPin,
  isAuthorized,
  isPin,
  isPinFixed,
  isPinSet,
  jsonResponse,
  replacePin,
} from "./lib/auth";

/**
 * GET  → has a PIN been chosen yet?
 * POST { action: "setup", pin }           → choose the first PIN
 * POST { action: "unlock", pin }          → swap the PIN for a device token
 * POST { action: "change", pin, newPin }  → from an unlocked device, with the current PIN
 */
export default async (req: Request) => {
  if (req.method === "GET") return jsonResponse({ pinSet: await isPinSet() });
  if (req.method !== "POST") return jsonResponse({ error: "method not allowed" }, 405);

  let body: { action?: unknown; pin?: unknown; newPin?: unknown } | null;
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: "invalid json" }, 400);
  }
  const { action, pin, newPin } = body ?? {};
  if (!isPin(pin)) return jsonResponse({ error: "a PIN is 4 digits" }, 400);

  if (action === "setup") {
    const token = await createPin(pin);
    return token ? jsonResponse({ token }) : jsonResponse({ error: "already set" }, 409);
  }

  if (action !== "unlock" && action !== "change") return jsonResponse({ error: "unknown action" }, 400);
  if (action === "change") {
    if (!(await isAuthorized(req))) return jsonResponse({ error: "locked" }, 401);
    if (!isPin(newPin)) return jsonResponse({ error: "a PIN is 4 digits" }, 400);
    if (isPinFixed()) return jsonResponse({ error: "fixed" }, 409);
  }

  const result = await checkPin(pin);
  if (!result.ok) {
    const { waitSeconds, triesLeft } = result;
    return jsonResponse({ error: "wrong pin", waitSeconds, triesLeft }, waitSeconds ? 429 : 403);
  }
  return jsonResponse({ token: action === "change" ? await replacePin(newPin as string) : result.token });
};

export const config = {
  path: "/api/auth",
};

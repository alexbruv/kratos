import { describe, expect, it } from "vitest";
import { urlBase64ToUint8Array } from "../push";

describe("urlBase64ToUint8Array", () => {
  it("decodes a base64url string with no padding needed", () => {
    // "AAECAw" (base64url, length divisible by 4) decodes to bytes [0, 1, 2, 3].
    expect([...urlBase64ToUint8Array("AAECAw")]).toEqual([0, 1, 2, 3]);
  });

  it("decodes a base64url string that needs padding", () => {
    // "AQ" (length 2, needs "==" padding) decodes to a single byte [1].
    expect([...urlBase64ToUint8Array("AQ")]).toEqual([1]);
  });

  it("converts URL-safe characters (- and _) back to standard base64 (+ and /)", () => {
    // 0xFB 0xFF base64-encodes to "-/8=" in standard form, "-_8" in URL-safe form.
    expect([...urlBase64ToUint8Array("-_8")]).toEqual([0xfb, 0xff]);
  });

  it("round-trips the real VAPID public key length (produces 65 raw bytes)", () => {
    const VAPID_PUBLIC_KEY =
      "BF-TuU7YBX7qEMcG__XW5H-4LLr2dbAwmZYHomflWqsswPnZu-S9jbhrQNGG9gBsvG8AVeRo3OU5VvPAEssWTJ8";
    expect(urlBase64ToUint8Array(VAPID_PUBLIC_KEY)).toHaveLength(65);
  });
});

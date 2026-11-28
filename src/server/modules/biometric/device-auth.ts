import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * Per-device API keys for the biometric webhook.
 *
 * The key is 256 bits of randomness, so a plain SHA-256 of it is a safe thing to store
 * (a slow password hash is only needed for low-entropy secrets). The plaintext key is
 * shown once when a device is registered or rotated and is never stored.
 */

const KEY_PREFIX = "phk_";
const HASH_HEX_LENGTH = 64;

export function generateDeviceKey(): string {
  return KEY_PREFIX + randomBytes(32).toString("base64url");
}

export function hashDeviceKey(key: string): string {
  return createHash("sha256").update(key, "utf8").digest("hex");
}

/** True when a stored value looks like a real key hash (legacy placeholders do not). */
export function isKeyHash(value: string): boolean {
  return value.length === HASH_HEX_LENGTH && /^[0-9a-f]+$/.test(value);
}

export function verifyDeviceKey(providedKey: string, storedHash: string): boolean {
  if (!isKeyHash(storedHash)) return false;
  const provided = Buffer.from(hashDeviceKey(providedKey), "hex");
  const stored = Buffer.from(storedHash, "hex");
  if (provided.length !== stored.length) return false;
  return timingSafeEqual(provided, stored);
}

/** Reads the key from `x-device-key` or `Authorization: Bearer <key>`. */
export function extractDeviceKey(headers: Headers): string | null {
  const direct = headers.get("x-device-key");
  if (direct && direct.trim()) return direct.trim();
  const auth = headers.get("authorization");
  if (auth && /^bearer\s+/i.test(auth)) {
    const token = auth.replace(/^bearer\s+/i, "").trim();
    if (token) return token;
  }
  return null;
}

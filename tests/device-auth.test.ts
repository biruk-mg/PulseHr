import test from "node:test";
import assert from "node:assert/strict";
import {
  extractDeviceKey,
  generateDeviceKey,
  hashDeviceKey,
  isKeyHash,
  verifyDeviceKey,
} from "../src/server/modules/biometric/device-auth";

test("a generated key verifies against its own hash only", () => {
  const key = generateDeviceKey();
  const hash = hashDeviceKey(key);
  assert.ok(key.startsWith("phk_") && key.length > 40);
  assert.ok(isKeyHash(hash));
  assert.equal(verifyDeviceKey(key, hash), true);
  assert.equal(verifyDeviceKey(key + "x", hash), false);
  assert.equal(verifyDeviceKey(generateDeviceKey(), hash), false);
});

test("keys are unique", () => {
  assert.notEqual(generateDeviceKey(), generateDeviceKey());
});

test("legacy placeholder hashes never verify", () => {
  for (const legacy of ["webhook-ingested", "demo-device-key-hash", "", "disabled"]) {
    assert.equal(isKeyHash(legacy), false);
    assert.equal(verifyDeviceKey("anything", legacy), false);
  }
});

test("key extraction from headers", () => {
  assert.equal(extractDeviceKey(new Headers({ "x-device-key": " abc " })), "abc");
  assert.equal(extractDeviceKey(new Headers({ authorization: "Bearer tok123" })), "tok123");
  assert.equal(extractDeviceKey(new Headers({ authorization: "Basic xyz" })), null);
  assert.equal(extractDeviceKey(new Headers()), null);
});

import test from "node:test";
import assert from "node:assert/strict";
import { verifyWebsiteAvailability, websiteVariants } from "../src/services/website-availability.js";

function response(status, url = "https://example.test/") {
  return { status, url, ok: status >= 200 && status < 300, text: async () => "" };
}

test("generates bounded protocol and www variants", () => {
  const variants = websiteVariants("https://example.test/path");
  assert.equal(variants.length, 4);
  assert.ok(variants.includes("https://example.test/path"));
  assert.ok(variants.includes("http://www.example.test/path"));
});

test("a retry can prove the website is available", async () => {
  let calls = 0;
  const result = await verifyWebsiteAvailability("https://example.test", {
    fetchImpl: async () => {
      calls += 1;
      if (calls === 1) throw new Error("fetch failed: ECONNRESET");
      return response(200);
    },
    renderer: async () => { throw new Error("browser should not run"); },
  });
  assert.equal(result.classification, "AVAILABLE");
  assert.equal(result.attempts.length, 2);
});

test("browser success overrides direct bot blocking", async () => {
  const result = await verifyWebsiteAvailability("https://example.test", {
    fetchImpl: async () => response(403),
    renderer: async () => ({ rendered: true, screenshots: {} }),
  });
  assert.equal(result.classification, "AVAILABLE");
  assert.equal(result.attempts.at(-1).method, "browser");
});

test("repeated HTTP and browser failures confirm downtime", async () => {
  const result = await verifyWebsiteAvailability("https://example.test", {
    fetchImpl: async () => response(503),
    renderer: async () => ({ rendered: false, error: "net::ERR_CONNECTION_REFUSED" }),
  });
  assert.equal(result.classification, "CONFIRMED_DOWN");
  assert.ok(result.evidence.length <= 7);
});

test("crawler blocking remains distinct from customer-facing downtime", async () => {
  const result = await verifyWebsiteAvailability("https://example.test", {
    fetchImpl: async () => response(403),
    renderer: async () => ({ rendered: false, error: "403 Forbidden bot challenge" }),
  });
  assert.equal(result.classification, "BOT_BLOCKED");
});

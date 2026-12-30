import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildContentSecurityPolicy,
  buildSecurityHeaders,
} from "../security-headers.mjs";

describe("buildContentSecurityPolicy", () => {
  it("pins production script and connect sources", () => {
    const csp = buildContentSecurityPolicy({ isDev: false });
    const directives = csp.split("; ");
    assert.equal(directives[0], "default-src 'self'");
    assert.equal(directives[1], "script-src 'self' 'unsafe-inline'");
    assert.equal(
      directives[5],
      "connect-src 'self' https://api.openai.com",
    );
    assert.ok(!csp.includes("unsafe-eval"));
    assert.ok(directives.includes("frame-ancestors 'none'"));
    assert.ok(directives.includes("object-src 'none'"));
  });

  it("allows eval and websockets only in development", () => {
    const csp = buildContentSecurityPolicy({ isDev: true });
    const directives = csp.split("; ");
    assert.equal(directives[1], "script-src 'self' 'unsafe-inline' 'unsafe-eval'");
    assert.equal(
      directives[5],
      "connect-src 'self' https://api.openai.com ws: wss:",
    );
  });
});

describe("buildSecurityHeaders", () => {
  it("ships the full response header set", () => {
    const headers = Object.fromEntries(
      buildSecurityHeaders({ isDev: false }).map(({ key, value }) => [key, value]),
    );
    assert.equal(headers["Strict-Transport-Security"], "max-age=63072000; includeSubDomains; preload");
    assert.equal(headers["X-Content-Type-Options"], "nosniff");
    assert.equal(headers["X-Frame-Options"], "DENY");
    assert.equal(headers["Cross-Origin-Opener-Policy"], "same-origin");
    assert.equal(headers["Referrer-Policy"], "strict-origin-when-cross-origin");
    assert.equal(headers["Permissions-Policy"], "camera=(), microphone=(), geolocation=()");
    assert.equal(headers["X-DNS-Prefetch-Control"], "off");
  });

  it("keeps the response header set scoped and predictable", () => {
    const headers = buildSecurityHeaders({ isDev: false });
    assert.equal(headers.length, 8);
  });
});

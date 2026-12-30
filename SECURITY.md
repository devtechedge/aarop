# Security Assessment - AAROP

**Updated:** 2026-12-31
**Scope:** Auth, XSS, injection, secrets, CORS, supply chain, HTTP headers, calculator sandbox
**Context:** Public deploy at https://aarop.vercel.app/ is a **100% client-side Next.js 16 demo** with a deterministic mock provider and no first-party API routes. The Python `core/` engine is an **offline reference implementation** (no network, no API keys).

## Summary

| Area | Risk | Notes |
|------|------|-------|
| Authentication | N/A | No login, sessions, cookies, roles, or mutating API |
| XSS | Low | Objectives, traces, and results render as React text. One static `dangerouslySetInnerHTML` for the no-flash theme boot script; it interpolates no user input |
| Injection (SQL) | N/A | No database on either path |
| Calculator | Low (bounded) | Python AST evaluator and TypeScript recursive-descent parser. No `eval`, no `Function`, no attribute access or imports; input length, exponent, and result magnitude capped |
| Secrets | Low | No `.env` committed. Optional OpenAI key stays in React state, is sent directly to `api.openai.com`, and is never logged or persisted |
| CORS | N/A | No first-party API routes |
| HTTP headers | Hardened | CSP, HSTS, COOP, frame deny, nosniff, referrer, permissions, DNS-prefetch off |
| Supply chain | Clean | Runtime deps: `next`, `react`, `react-dom`. `npm audit --omit=dev --audit-level=high` passes. Python runtime deps: none |

## Controls

### Calculator parsing

`core/src/aarop/tools/registry.py` exports `safe_eval_arithmetic`, an AST walker that allows numeric literals, `+ - * / **`, unary signs, and parentheses only. `web-demo/lib/aarop.ts` exports `safeCalc`, a recursive-descent parser with the same grammar. Both reject non-numeric tokens, division by zero, exponents above 100, non-finite results, and absolute results above 1e12. Unit tests cover code injection, overflow, and malformed input on both paths.

### HTTP headers

`web-demo/security-headers.mjs` builds the shared header set consumed by `web-demo/next.config.mjs`:

- `Content-Security-Policy`: `default-src 'self'`; `script-src 'self' 'unsafe-inline'` (plus `'unsafe-eval'` in development only); `style-src 'self' 'unsafe-inline'`; `img-src 'self' data: blob:`; `font-src 'self'`; `connect-src 'self' https://api.openai.com` (plus `ws: wss:` in development only); `frame-ancestors 'none'`; `object-src 'none'`; `base-uri 'self'`; `form-action 'self'`.
- `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`
- `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Cross-Origin-Opener-Policy: same-origin`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, `X-DNS-Prefetch-Control: off`
- Vercel/Next emits `Cache-Control: public, max-age=31536000, immutable` automatically for hashed `/_next/static` assets; no custom cache rule is needed.

`poweredByHeader` is disabled and `reactStrictMode` is enabled.

### Optional browser-to-OpenAI narration

The demo can send one narration request to `https://api.openai.com/v1/chat/completions` from the browser. The key lives in React state (`type="password"`, `autoComplete="off"`), is not written to `localStorage`, and is not sent to AAROP servers. Requests are bounded by a 20-second timeout and a 4,000-character prompt cap; non-OK responses return only the HTTP status. Do not add a server-side proxy that forwards keys.

## HTTP surface

| Path | Auth | Notes |
|------|------|-------|
| `/` live demo | None | Client-side agentic loop |
| Python `examples/run_demo.py` | None | Offline CLI, no bind |

No `app/api/` routes, no Socket.io, no hello-world placeholder APIs.

## Secrets and configuration

Root and `web-demo/` `.gitignore` exclude `.env`, `.env.*`. No `.env.example` is required: the demo has no server secrets. CI uses no repository secrets.

## Residual risk

- No authentication on the public site (no accounts or user data to protect).
- The optional OpenAI key is trusted to the visitor's own browser and OpenAI.
- The Python tool registry is an in-process contract demo, not a container/seccomp sandbox. Do not run untrusted tools in-process in a hosted agent platform.
- Live LLM, Temporal, Postgres, pgvector, and OpenTelemetry components live in the reference architecture documentation, not in the deployed demo.

## Re-test

```bash
cd core && pip install -e ".[dev]" && pytest --cov=aarop --cov-fail-under=85
cd web-demo && npm ci && npm test && npm run typecheck && npm run build && npm audit --omit=dev --audit-level=high && npm run test:e2e
```

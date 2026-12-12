# Spec: Set Fastify trustProxy so the per-IP rate limits work behind the Next rewrite (#122)

## Objective

Behind the Next `/api` rewrite every request reaches the API from the Next server's address, so the per-IP buckets (`chatThrottlers` `ip`, `consentThrottlers` `ip`, both keyed on `req.ip` by the `@nestjs/throttler` default tracker) collapse into one global bucket and one client can rate-limit everyone. Add an opt-in, zod-validated `TRUST_PROXY` allow-list of proxy addresses, passed to Fastify `trustProxy`, so `req.ip` comes from `x-forwarded-for` only when the immediate peer is a listed proxy. Chat is already mounted (#51), so this is live.

## Acceptance criteria

1. `TRUST_PROXY` env var: optional; unset or blank means no proxy is trusted (`req.ip` is the socket address, current behaviour).
2. When set, it is a comma-separated list of IPs or CIDRs (IPv4 or IPv6, e.g. `127.0.0.1,::1`). Anything else fails `validateEnv` with `Invalid env: TRUST_PROXY`: `true`, `*`, `all`, hop counts (`1`), hostnames, bad prefixes, and trust-everything ranges (`/0`).
3. `main.ts` builds its adapter from the validated env through one exported helper; tests use the same helper.
4. With `TRUST_PROXY=127.0.0.1` and requests arriving from `127.0.0.1`: two clients with different `x-forwarded-for` get separate per-IP buckets; a spoofed extra left-most XFF entry (`x-forwarded-for: <spoof>, <client>`) lands in `<client>`'s bucket.
5. With `TRUST_PROXY` set, a request from an address not in the list is bucketed by its socket address whatever XFF says (direct clients cannot spoof).
6. With `TRUST_PROXY` unset, XFF is ignored: different XFF values from one socket share one bucket.
7. `.env.example` documents the var, the recommended value, and the deployment precondition below. CLAUDE.md "Built today" mentions it.
8. `pnpm lint && pnpm typecheck && pnpm test` pass; `pnpm test:int` unaffected.

## Design decisions (with evidence)

- **IP/CIDR list only, no hop count.** Fastify 5.12.8 fails closed on a number: `getTrustProxyFn` returns `() => false` for `typeof tp === 'number'` (`node_modules/.pnpm/fastify@5.12.8/node_modules/fastify/lib/request.js:53-57`, docs `fastify/docs/Reference/Server.md` "trustProxy"). A string is split on `,`, trimmed and compiled by `@fastify/proxy-addr` (`request.js:58-62`). So the validated string is passed through unchanged, no conversion.
- **Secure default: unset = `false`.** Matches the #31 decision in `docs/ai-workflow-log.md` ("trustProxy is deferred to deployment") and keeps dev/tests unchanged.
- **Next 16.4.6 does not add `x-forwarded-for` on an external rewrite.** The rewrite goes `router-server.js:470` -> `proxyRequest` (`apps/web/node_modules/next/dist/server/lib/router-utils/proxy-request.js`), which builds an httpxy `ProxyServer` with only `changeOrigin`, `ignorePath`, `ws`, `proxyTimeout` and `x-forwarded-host`; no `xfwd`, so httpxy's HTTP pass that would set `x-forwarded-for` from the socket is skipped (`compiled/httpxy/index.js`, `if(!r.xfwd)return`). The `x-forwarded-for ??= socket.remoteAddress` in `server/base-server.js:604` only runs for requests Next renders itself, not for rewrites. Result: the API receives exactly the XFF the caller of Next sent, or none. Next user code cannot fix this: `NextRequest.ip` was removed in 15 (`docs/01-app/02-guides/upgrading/version-15.md`).
- **Therefore `TRUST_PROXY` must only be set when an edge proxy in front of Next (hosting platform, nginx, Cloudflare) overwrites or appends `x-forwarded-for` with the real client IP.** Next passes that header through, the API trusts only the Next hop, and `req.ip` is the right-most XFF entry, which the edge wrote. With `next start` exposed directly, setting it would let any client choose its bucket; leave it unset there (one global bucket, today's behaviour). `.env.example` says this.
- **Recommended value `127.0.0.1,::1`.** The API listens on `localhost` (`main.ts`) and Next reaches it via `API_URL` (default `http://localhost:5555`), so the Next hop is loopback over either family.
- **Wiring.** Fastify reads `trustProxy` at construction, before Nest's `ConfigService` exists. `main.ts` awaits `ConfigModule.envVariablesLoaded` (so `.env` is in `process.env`), calls `validateEnv(process.env)`, and passes the result to `createFastifyAdapter(env)` in `app.setup.ts` (`new FastifyAdapter({ trustProxy: env.TRUST_PROXY ?? false })`). Existing tests that build `new FastifyAdapter()` stay as they are.
- **Test without Docker.** Bucketing is `normalizeIp(req.ip)` (`@nestjs/throttler` `throttler.guard.js:154-156`), so a unit test with a throwaway controller behind `JsonThrottlerGuard` (limit 1) and `app.inject({ remoteAddress, headers: { 'x-forwarded-for' } })` proves criteria 4-6 end to end through the real adapter.

## Out of scope

- Making Next itself forward a trustworthy client IP (a custom Next server, or a platform-specific helper such as `@vercel/functions` `ipAddress`). Follow-up once the deployment target is chosen.
- `proxy-addr` keywords (`loopback`, `uniquelocal`), dotted netmasks, shared rate-limit storage.

## Open questions

- Deployment target is not decided. If it has no edge proxy that sets XFF, this change stays inert (unset) and the global-bucket problem remains until the follow-up above.

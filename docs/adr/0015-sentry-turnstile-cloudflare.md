# 0015 — Sentry error reporting, Cloudflare Turnstile on login, client IP from Cloudflare and the BFF

- Status: Accepted
- Date: 2026-12-02

## Context

The API is meant to run on the internet behind Cloudflare (proxy, WAF, rate limiting at the edge), with the front on its own host. Three needs follow:

- **Know about crashes.** A `500` is logged with a correlation id (ADR 0009), but nobody reads logs until a user complains.
- **Stop bots on `POST /auth/token`.** The throttler (ADR 0011) slows password guessing per IP; a botnet with many IPs still gets through.
- **Know who the visitor is.** Behind Cloudflare, the TCP peer is a Cloudflare edge server; behind the BFF (ADR 0008), it is the front's server. Throttling and the captcha need the visitor's IP, which Cloudflare sends in `CF-Connecting-IP` and the BFF in `X-Forwarded-For`.

## Decision

### Sentry, for unexpected errors only

- **`@sentry/nestjs`, on only when `SENTRY_DSN` is set** (validated as a URL). Without it, and in tests, the `ErrorReporter` port is bound to a no-op adapter: nothing leaves the process.
- **Only unexpected errors are reported**: a `5xx` that is neither a domain error nor an `HttpException`. `4xx` problems, domain errors and deliberate `503`s (readiness, captcha outage) are business as usual, not bugs. The `ProblemDetailsFilter` decides, through the port; Sentry's `beforeSend` applies the same rule to whatever else captures an error.
- **The event carries the tag `request_id`**, equal to the `correlationId` of the problem+json answer and to the pino request id: a support ticket quoting it finds both the logs and the Sentry event.
- **`instrument.ts` is preloaded** with `node --import ./dist/instrument.js` (`pnpm start`). In ESM every static import is linked before any code runs, so importing it first from `main.ts` would come too late to instrument Express and `pg`. It imports no Nest module.
- `SENTRY_ENVIRONMENT` (default `NODE_ENV`), `SENTRY_RELEASE` and `SENTRY_TRACES_SAMPLE_RATE` (default `0.1`) come from the environment.

### Turnstile on `POST /auth/token`

- **A `CaptchaVerifier` port in the auth domain**, answering `passed`, `rejected` (with Cloudflare's reasons) or `unavailable`. `IssueAccessToken` checks it before the credentials: a bot learns nothing about the accounts.
- **The Turnstile adapter** posts `secret`, `response` and `remoteip` (left out when the client IP is unknown) to `siteverify`, with a 3 s timeout. One call per login and no retry, so no `idempotency_key`.
- **A token Cloudflare accepted must also be ours**: its `action` must be `login` (the front gives the login widget that action), and its `hostname` must be in `TURNSTILE_EXPECTED_HOSTNAMES` when that allow-list is set (empty skips the check, for local runs). Otherwise `422 captcha_failed`. Cloudflare's test secrets answer without an `action` and with the hostname `example.com`; only those answers (`metadata.result_with_testing_key`) skip the action check, and they need an empty allow-list. A success **without** `action` from a real secret means the widget was set up without one: a deployment mistake, answered `503 captcha_unavailable` rather than blaming the visitor with a `422`.
- **Fail closed**: an invalid, expired or reused token is `422 captcha_failed`; Cloudflare unreachable, slow, answering garbage or refusing our secret is `503 captcha_unavailable` with `Retry-After: 30`. Logins stop rather than letting bots through.
- **Production cannot weaken it**: with `NODE_ENV=production` the API refuses to start on `TURNSTILE_ENABLED=false` or on one of Cloudflare's public test secrets (`1x`/`2x`/`3x…AA`).
- **Order: throttle → captcha → credentials.** The throttler guard runs first, so a bot burning tokens still ends up with `429` and costs no `siteverify` call.
- The browser sends the token in the body field `captchaToken`. `TURNSTILE_ENABLED=false` turns the check off (a warning is logged at startup); `.env.example` holds Cloudflare's public always-passes test secret, never a real key. The test app swaps the verifier for a fake through DI.

### Client IP: trusted proxies by IP range, `CF-Connecting-IP` only from a Cloudflare peer

- **Express `trust proxy` is a function of the address: Cloudflare's ranges ∪ `TRUSTED_PROXY_RANGES`.** Express walks `X-Forwarded-For` from the socket and stops at the first address outside them, so a chain browser → Cloudflare → BFF → API resolves to the browser and anything a visitor prepends is ignored.
- **`TRUSTED_PROXY_RANGES`** (CIDRs, default empty) lists the BFF's egress addresses. **Precedence:** as soon as a range is configured (BFF or Cloudflare), the ranges are the only trusted proxies; the `TRUST_PROXY` hop count is a legacy setting used only without ranges, and the API refuses to start when both are set. Ranges must be `/8` or narrower in IPv4, `/16` in IPv6, without zone id.
- **`TRUST_CF_CONNECTING_IP=true` adds Cloudflare's published IP ranges to the trusted proxies**, matching the IPv4 and IPv6 CIDRs of <https://www.cloudflare.com/ips-v4> and `/ips-v6`, committed with their source and date (`cloudflare-ip-ranges.constants.ts`) and replaceable with `CLOUDFLARE_IP_RANGES`. It requires `TRUST_PROXY=0`: a hop count would trust whatever peer connects.
- **`CF-Connecting-IP` is read only when the immediate TCP peer is inside Cloudflare's ranges, the header holds a single valid IP, and that IP is outside every trusted range** (Cloudflare's and `TRUSTED_PROXY_RANGES`). When the BFF sits between the browser and Cloudflare, Cloudflare's client is the BFF, so the header names the BFF and the visitor comes from the `X-Forwarded-For` walk (`req.ip`) instead. A client reaching the origin directly is keyed on its socket address, whatever `CF-Connecting-IP` or `X-Forwarded-For` it forges.
- **Supported topologies** (the BFF must keep the incoming `X-Forwarded-For` and append its own client; a forged leftmost entry is never reached because the walk stops at the first untrusted address):

| Chain (left to right)                   | Immediate peer of the API                     | The visitor comes from                                                                    |
| --------------------------------------- | --------------------------------------------- | ----------------------------------------------------------------------------------------- |
| browser → API                           | the browser                                   | the socket address; `X-Forwarded-For` and `CF-Connecting-IP` are ignored                  |
| browser → BFF → API                     | the BFF (`TRUSTED_PROXY_RANGES`)              | `X-Forwarded-For`, walked across the BFF                                                  |
| browser → Cloudflare → API              | Cloudflare                                    | `CF-Connecting-IP`                                                                        |
| browser → Cloudflare → BFF → API        | the BFF                                       | `X-Forwarded-For`, walked across the BFF and Cloudflare                                   |
| browser → BFF → Cloudflare → API (§8.1) | Cloudflare, with `CF-Connecting-IP` = the BFF | `X-Forwarded-For`, walked across Cloudflare and the BFF: the header names a trusted proxy |

- The same client IP keys the throttler and becomes Turnstile's `remoteip`.
- **The firewall in front of the API should accept only Cloudflare's ranges and the BFF's egress IPs**, so nobody bypasses the WAF and the edge rate limits. The committed list must be refreshed when Cloudflare publishes a change (rare, announced).
- **Authenticated Origin Pulls (mTLS) are recommended in production.** Cloudflare's ranges are shared by every Cloudflare customer: someone else's zone could point at our origin from those addresses and set `CF-Connecting-IP`. With Authenticated Origin Pulls, the origin's TLS terminator only accepts connections presenting Cloudflare's client certificate for our zone (a per-zone certificate rather than the shared one), which closes that gap.

## Alternatives considered

- **Self-hosted error tracking (GlitchTip, Sentry self-hosted) or log-based alerting only.** GlitchTip speaks the Sentry protocol, but it is one more service to run and secure for a kata. The port keeps the switch to a DSN change.
- **Report every error and filter in Sentry.** Noisy, costs quota, and ships `4xx` request details that are none of Sentry's business.
- **reCAPTCHA or hCaptcha.** reCAPTCHA feeds Google's tracking and needs consent in the EU; hCaptcha shows more puzzles. Turnstile is free, mostly invisible, and Cloudflare already fronts the API.
- **Fail open when Cloudflare is down.** Keeps logins working, but an outage would switch the bot protection off. The throttler alone does not stop a botnet.
- **`X-Forwarded-For` with a hop count (`TRUST_PROXY`).** Spoofable without peer ranges: a client reaching the origin directly writes its own `X-Forwarded-For` and is trusted as one hop. The hop count is also fragile with Cloudflare plus a load balancer. `CF-Connecting-IP`, accepted only from Cloudflare's ranges, holds exactly one IP set by Cloudflare.
- **Fetch Cloudflare's ranges at startup.** Always current, but the API would depend on cloudflare.com to boot; a committed list with an env override is simpler and auditable.

## Privacy

- Sentry receives **no personal data**: SDK 11's `dataCollection` (which replaced `sendDefaultPii`) collects no user, cookie, body, query string, SQL parameter or local variable, and no `Authorization`, cookie or client-IP header; `beforeSend` scrubs the event again (method, path and harmless headers only) and drops `user`. We send the stack trace and the request id.
- Turnstile sends Cloudflare the visitor's IP and the token, for bot detection only; Cloudflare already sees that IP as our proxy. Turnstile sets no tracking cookie.
- Both are processors to list in the privacy notice of a real deployment, with Sentry's EU data region chosen for the project.

## Consequences

- The front must render the Turnstile widget and send `captchaToken` with the login (lot L7).
- `pnpm dev` does not load Sentry; `pnpm start` does.
- The front's login widget must use the action `login`, or every token is refused.
- Deployment checklist: firewall restricted to Cloudflare's ranges and the BFF's egress IPs, Authenticated Origin Pulls on, `TRUST_CF_CONNECTING_IP=true` and `TRUSTED_PROXY_RANGES` with `TRUST_PROXY=0`, a real `TURNSTILE_SECRET_KEY`, `TURNSTILE_EXPECTED_HOSTNAMES` set to the front's host, `SENTRY_DSN` and `SENTRY_RELEASE` from the CI secrets.

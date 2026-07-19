# Observability runbook

TibiaRise uses Sentry for application errors, tracing, correlated logs, releases,
source maps, and cron check-ins. PostHog and Google Analytics remain separate
product-analytics systems and are controlled by the user's analytics consent.
Search crawling, IndexNow, webmaster tools, and AI-search referral operations are
covered by [SEARCH_DISCOVERY.md](./SEARCH_DISCOVERY.md).

Session Replay is deliberately disabled. Do not enable it until the LGPD/GDPR
consent flow and a separate PII review explicitly cover replay data.

## Deployment configuration

Generate one immutable release identifier per deployment, preferably the Git
commit SHA, and inject that exact value into both services:

- web browser, Node.js and edge: `NEXT_PUBLIC_SENTRY_RELEASE`;
- cron: `SENTRY_RELEASE`.

Use the same environment name in `NEXT_PUBLIC_SENTRY_ENVIRONMENT` and
`SENTRY_ENVIRONMENT`. Never use a runtime-generated fallback: it can split one
deployment across multiple Sentry releases.

Browser telemetry is disabled when a bundle configured as `production` runs on
`localhost`, `127.0.0.1`, or an IPv6 loopback. The confirmed synthetic Server
Action identifier `"x"` is dropped at the log boundary; other unknown action
identifiers remain visible because they can indicate a real stale deployment.

Environment values are separated by exposure and lifecycle:

| Scope | Variables | Handling |
| --- | --- | --- |
| Public runtime | `NEXT_PUBLIC_SENTRY_DSN`, `NEXT_PUBLIC_SENTRY_ENVIRONMENT`, `NEXT_PUBLIC_SENTRY_RELEASE` | May be embedded in the browser bundle; never contains credentials |
| Secret runtime | `SENTRY_DSN`, database and authentication credentials | Available only to server/edge/cron processes |
| Secret build only | `SENTRY_ORG`, `SENTRY_PROJECT`, `SENTRY_AUTH_TOKEN` | Available only during web/Cron artifact upload; remove after build |

The web build uploads source maps only when all build-only credentials and the
release are present. Uploaded maps are then deleted from public artifacts. A
deployment without that complete set still builds, but does not upload maps.

The Cron build emits external maps with embedded TypeScript sources. In the
same build workspace that produced `apps/cron/dist`, set `SENTRY_ORG`,
`SENTRY_PROJECT=tibiarise-cron`, `SENTRY_AUTH_TOKEN`, and `SENTRY_RELEASE`, then
run `npm run sentry:sourcemaps --workspace=@tibiarise/cron` before packaging the
artifact. The command injects debug IDs and uploads the matching files; none of
the build-only credentials belong in the runtime image.

For every deployment, confirm in Sentry that a controlled staging error has the
expected environment and release and resolves to the original TypeScript stack.
Inspect its request payload to confirm cookies, bodies, authorization headers,
API keys, and other PII are absent.

## Operational probes

`GET /api/health` is liveness. It is dynamic, uses `Cache-Control: no-store`, and
does not query the database. HTTP 200 returns:

```json
{"status":"ok","service":"web","release":"<deployment>","timestamp":"<ISO-8601>"}
```

`GET /api/ready` is readiness. It performs `SELECT 1` with a hard two-second
limit and uses `Cache-Control: no-store`. HTTP 200 returns `status: "ready"`,
`database: "ok"`, and `latencyMs`. Rejection or timeout returns HTTP 503 with
only `status: "not_ready"` and `database: "unavailable"`.

The external uptime monitor must poll `/api/health` from at least two regions.
Deployment orchestration may poll `/api/ready`, but general uptime monitoring
must not: every readiness request consumes a database connection and query.

## Database connection monitoring

The shared Prisma adapter bounds every process to five PostgreSQL connections,
a ten-second connection acquisition timeout, and a thirty-second idle timeout.
Tune these values only through `DATABASE_POOL_MAX`,
`DATABASE_POOL_CONNECTION_TIMEOUT_MS`, and
`DATABASE_POOL_IDLE_TIMEOUT_MS`; invalid or excessive values fall back to the
documented defaults. In serverless production, `DATABASE_URL` must target the
provider's transaction/session pooler rather than an unbounded direct endpoint.

After a database or pool change, watch `pg.connect`, `pg-pool.connect`, Prisma
P2028, and `Connection terminated unexpectedly` for at least 24 hours. The
initial success threshold is zero connection acquisitions above ten seconds and
zero P2028/terminated-connection errors. If either remains, correlate the trace
with provider connection saturation before raising repository pool limits.

## Cron monitoring

Coolify Scheduled Tasks and Sentry Cron Monitors use the same canonical config:

| Job | Command | Schedule | Timezone | Sentry monitor |
| --- | --- | --- | --- | --- |
| Seed experience | `node --enable-source-maps dist/index.js seed` | `0 */6 * * *` | `America/Sao_Paulo` | `tibiarise-seed` |
| Cleanup old data | `node --enable-source-maps dist/index.js cleanup` | `0 3 * * 0` | `America/Sao_Paulo` | `tibiarise-cleanup` |

Do not schedule `all` and do not create a `tibiarise-all` monitor. The command is
for controlled manual execution and emits separate check-ins for the concrete
jobs.

Each run sends `in_progress`, followed by `ok` or `error`. JSON logs always carry
`timestamp`, `level`, `service`, `environment`, `release`, `event`, `job`,
`jobRunId`, and `result`; completion records also carry `durationMs`. Correlate a
failure across Coolify logs, Sentry events, and check-ins using `jobRunId`.

After the first production deployment, run each command once in a controlled
window. Confirm that `tibiarise-seed` and `tibiarise-cleanup` appear under the
`tibiarise-cron` project, each check-in carries the expected environment, and a
controlled failure resolves to the original TypeScript line and deployed
release. No monitor in Sentry after this check means the Cron DSN is absent,
points at another project, or the scheduled command bypasses `dist/index.js`.

## Initial alert policy

Configure these thresholds in production and route them to the confirmed on-call
channel plus the service-owner destination:

| Signal | Initial threshold |
| --- | --- |
| New or regressed Sentry issue | Notify immediately |
| Web/API failure rate | Above 2% for 5 minutes |
| Web/API p95 latency | Above 1 second for 10 minutes |
| Liveness | Failing from 2 or more regions for 2 consecutive checks |
| Readiness | 2 consecutive HTTP 503 responses during deployment or diagnosis |
| Cron missed run | Sentry monitor missed according to its schedule and check-in margin |
| Cron failed/partial run | Any `error`, `returned_failure`, `partial_failure`, or non-zero exit |

Record the final destination names and perform a test delivery before declaring
the alert setup complete. Threshold changes require a runbook update so Coolify,
Sentry, and this repository remain synchronized.

## Deployment checklist

- Confirm web and cron use the same release and environment.
- Confirm build-only Sentry credentials are absent from runtime containers.
- Confirm source maps map a controlled staging stack and are not publicly served.
- Check `/api/health` externally and `/api/ready` against the deployment database.
- Confirm both Coolify schedules, timezone, commands, and Sentry monitor slugs.
- Confirm alert recipients and test delivery for every route.
- Search the committed diff for DSNs, tokens, cookies, passwords, and private keys.
- Confirm Session Replay remains disabled and analytics consent is unchanged.

## Controlled end-to-end validation

The validation harness returns 404 unless both secret runtime variables are set:
`OBSERVABILITY_VALIDATION_ENABLED=true` and a strong random
`OBSERVABILITY_VALIDATION_TOKEN`. Keep it disabled by default and never give the
token a `NEXT_PUBLIC_` prefix.

During an approved staging or production window:

1. Send `POST /api/observability-validation/session` with the token only in the
   `Authorization: Bearer ...` header. The response stores a 15-minute signed
   session in a `Secure`, `HttpOnly`, `SameSite=Strict`, `__Host-` cookie.
2. Open `/{locale}/observability-validation/browser-error` and use its explicit
   button to trigger a browser render failure.
3. Send authenticated `POST` requests to
   `/api/observability-validation/node-error` and
   `/api/observability-validation/edge-error`.
4. For every event, verify environment, release, mapped TypeScript stack, and the
   absence of the token, cookie, request body, sensitive headers, PII, and Replay.
5. Verify `/api/health` externally; verify `/api/ready` with a healthy database
   and controlled rejection/timeout conditions.
6. Run cron success and controlled failure paths. Correlate JSON, `jobRunId`, exit
   code, and check-ins; then exercise a missed run and every documented alert.
7. Attach timestamps, event/check-in links, sanitized logs, monitor screenshots,
   alert deliveries, and any follow-ups to TIB-18.
8. Set `OBSERVABILITY_VALIDATION_ENABLED=false`, remove the token from the
   environment, redeploy, and confirm every harness URL returns 404.

Never place the token in a query string, command output, screenshot, source map,
browser storage, log, or Sentry event.

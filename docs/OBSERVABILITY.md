# Operations runbook

TibiaRise uses PostHog as the canonical observability destination. Browser
exceptions are captured by `posthog-js`, Next.js server errors by
`@posthog/next`, and cron job failures by `posthog-node`. Structured JSON logs,
health probes, and the external uptime monitor remain operational fallbacks
for diagnosis and availability checks. Search crawling, IndexNow, webmaster
tools, and AI-search referral operations are covered by
[SEARCH_DISCOVERY.md](./SEARCH_DISCOVERY.md).

Browser and Next.js captures follow the user's analytics consent. Cron events
contain no end-user identity and use the fixed `tibiarise-cron` PostHog
distinct ID.

## Deployment configuration

Vercel supplies `VERCEL_GIT_COMMIT_SHA` when available. The web health endpoint
and cron logs expose it as the release identifier; local development leaves it
empty. Keep deployment credentials separate from runtime containers and never
place API keys, database credentials, or authentication material in logs.

Configure `NEXT_PUBLIC_POSTHOG_KEY` and `NEXT_PUBLIC_POSTHOG_HOST` for the web
deployment. Configure `POSTHOG_API_KEY` and `POSTHOG_HOST` for the cron
container. The PostHog project key is required for exception capture; if the
cron key is absent, cron execution continues with structured logs only.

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

## Cron monitoring

Configure Coolify Scheduled Tasks with the following canonical jobs:

| Job | Command | Schedule | Timezone |
| --- | --- | --- | --- |
| Seed experience | `node dist/index.js seed` | `0 */6 * * *` | `America/Sao_Paulo` |
| Cleanup old data | `node dist/index.js cleanup` | `0 3 * * 0` | `America/Sao_Paulo` |

Do not schedule `all`; it is for controlled manual execution. JSON logs carry
`timestamp`, `level`, `service`, `environment`, `release`, `event`, `job`,
`jobRunId`, and `result`; completion records also carry `durationMs`. Use
`jobRunId` to correlate a failure across the cron logs.

## Initial alert policy

Configure these thresholds in production and route them to the confirmed on-call
channel plus the service-owner destination:

| Signal | Initial threshold |
| --- | --- |
| Web/API failure rate | Above 2% for 5 minutes |
| Web/API p95 latency | Above 1 second for 10 minutes |
| PostHog exception event | Any new production `$exception` event; group recurring errors by fingerprint |
| Liveness | Failing from 2 or more regions for 2 consecutive checks |
| Readiness | 2 consecutive HTTP 503 responses during deployment or diagnosis |
| Cron missing log or missed schedule | Investigate immediately after its expected window |
| Cron failed/partial run | Any `error`, `returned_failure`, `partial_failure`, or non-zero exit |

Record the final destination names and perform a test delivery before declaring
the alert setup complete. Threshold changes require a runbook update so Coolify
and this repository remain synchronized.

## Deployment checklist

- Check `/api/health` externally and `/api/ready` against the deployment database.
- Confirm both Coolify schedules, timezone, and commands.
- Confirm alert recipients and test delivery for every route.
- Search the committed diff for tokens, cookies, passwords, DSNs, and private keys.
- Confirm analytics consent is unchanged.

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
4. Verify the resulting `$exception` events in PostHog, including the
   `nextjs_*` request properties where available.
5. Verify `/api/health` externally; verify `/api/ready` with a healthy database
   and controlled rejection/timeout conditions.
6. Run cron success and controlled failure paths. Correlate PostHog events,
   JSON logs, `jobRunId`, and exit code; then exercise every documented alert.
7. Attach timestamps, sanitized logs, alert deliveries, and any follow-ups to
   TIB-18.
8. Set `OBSERVABILITY_VALIDATION_ENABLED=false`, remove the token from the
   environment, redeploy, and confirm every harness URL returns 404.

Never place the token in a query string, command output, screenshot, source map,
browser storage, or log.

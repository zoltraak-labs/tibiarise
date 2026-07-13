# Observability runbook

TibiaRise uses Sentry for application errors, tracing, correlated logs, releases,
source maps, and cron check-ins. PostHog and Google Analytics remain separate
product-analytics systems and are controlled by the user's analytics consent.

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

Environment values are separated by exposure and lifecycle:

| Scope | Variables | Handling |
| --- | --- | --- |
| Public runtime | `NEXT_PUBLIC_SENTRY_DSN`, `NEXT_PUBLIC_SENTRY_ENVIRONMENT`, `NEXT_PUBLIC_SENTRY_RELEASE` | May be embedded in the browser bundle; never contains credentials |
| Secret runtime | `SENTRY_DSN`, database and authentication credentials | Available only to server/edge/cron processes |
| Secret build only | `SENTRY_ORG`, `SENTRY_PROJECT`, `SENTRY_AUTH_TOKEN` | Available only during the web build; remove after build |

The web build uploads source maps only when all build-only credentials and the
release are present. Uploaded maps are then deleted from public artifacts. A
deployment without that complete set still builds, but does not upload maps.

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

## Cron monitoring

Coolify Scheduled Tasks and Sentry Cron Monitors use the same canonical config:

| Job | Command | Schedule | Timezone | Sentry monitor |
| --- | --- | --- | --- | --- |
| Seed experience | `node dist/index.js seed` | `0 */6 * * *` | `America/Sao_Paulo` | `tibiarise-seed` |
| Cleanup old data | `node dist/index.js cleanup` | `0 3 * * 0` | `America/Sao_Paulo` | `tibiarise-cleanup` |

Do not schedule `all` and do not create a `tibiarise-all` monitor. The command is
for controlled manual execution and emits separate check-ins for the concrete
jobs.

Each run sends `in_progress`, followed by `ok` or `error`. JSON logs always carry
`timestamp`, `level`, `service`, `environment`, `release`, `event`, `job`,
`jobRunId`, and `result`; completion records also carry `durationMs`. Correlate a
failure across Coolify logs, Sentry events, and check-ins using `jobRunId`.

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

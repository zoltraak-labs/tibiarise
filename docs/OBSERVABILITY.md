# Observability

TibiaRise uses Sentry for application errors, distributed tracing, correlated logs,
releases, and production source maps. PostHog and Google Analytics remain product
analytics tools and are controlled by the user's analytics consent.

## Sentry setup

Create a Sentry Next.js project and configure the variables documented in
`apps/web/.env.example`. Runtime events require `SENTRY_DSN` and
`NEXT_PUBLIC_SENTRY_DSN`. Production source maps additionally require
`SENTRY_ORG`, `SENTRY_PROJECT`, and the secret build-time `SENTRY_AUTH_TOKEN`.

Use the same release value in `SENTRY_RELEASE` and
`NEXT_PUBLIC_SENTRY_RELEASE`; the deployment commit SHA is recommended. Do not
expose `SENTRY_AUTH_TOKEN` as a public environment variable.

Sentry collection deliberately disables default PII. Session Replay is not
enabled because it must first be integrated with the existing LGPD/GDPR consent
flow.

## Health endpoints

- `GET /api/health` verifies that the web process can answer requests.
- `GET /api/ready` verifies database access with a two-second timeout.

An uptime monitor should check `/api/health`. Deployment readiness checks may use
`/api/ready`; it should not be polled at high frequency because it queries the
database.

## Cron monitoring

Set `SENTRY_DSN`, `SENTRY_ENVIRONMENT`, and `SENTRY_RELEASE` for the cron
container. The Node.js SDK captures errors, tracing, logs, runtime metrics, and
Sentry Cron check-ins. Every execution sends `in_progress`, then `ok` or `error`,
together with a unique `jobRunId` and duration. Seed and cleanup monitors are
upserted from their documented Coolify schedules, enabling missed-run alerts.

Cron logs are JSON on stdout so Coolify or any log collector can index fields.

## Suggested initial alerts

- New or regressed Sentry issue in production.
- API failure rate above 2% for five minutes.
- API p95 latency above one second for ten minutes.
- `/api/health` unavailable from two regions.
- Missing cron execution, any failed job, or partial world ingestion above 5%.
- Database readiness failure for more than two consecutive checks.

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

| Job | Command | Schedule |
| --- | --- | --- |
| Seed experience | `node dist/index.js seed --berlin-hours=1,4,7,10,13,16,19,22` | `50 * * * *` |
| Seed fallback after server save | `node dist/index.js seed --berlin-hours=11` | `5 * * * *` |
| Housekeeping | `node dist/index.js cleanup --berlin-hours=4` | `30 * * * *` |
| Ownership check | `node dist/index.js ownership --berlin-hours=2` | `30 * * * *` |
| Rename merge | `node dist/index.js renames --berlin-hours=3` | `15 * * * *` |
| Product snapshot | `node dist/index.js snapshot` | `0 12 * * *` |

Coolify fires schedules in the server's time zone and has no per-task time
zone. Server save follows Berlin's daylight saving, so no fixed schedule in
another zone is right all year. Each task fires hourly and `--berlin-hours`
lets it run only in the listed Berlin hours. Other runs log `cron.job.skipped`
and exit 0, with no PostHog event. This works on any server zone with a
whole-hour offset.

Why these times: tibia.com refreshes the highscores once an hour (around :40,
observed on 2026-10-28), not at server save, and a character's value only
changes on a refresh after it logs out. Server save logs everyone out, so the
first refresh after it (about 10:40 Berlin) is the only one with every
character's experience as of that server save. The seed places each
observation by when its data was produced (TibiaData's fetch time minus
`highscore_age`) and assigns that first post-save refresh to the cycle the
server save closed. The 10:50 run must catch it before the 11:40 refresh
replaces it, so 11:05 is its fallback. The other runs keep "today, as of last
logout" current. The hours above are Berlin hours, so they move with server
save when daylight saving changes.

`ownership`, `renames` and `seed` all call TibiaData, so keep them apart.
`renames` asks TibiaData about characters missing from the latest closed
cycle and joins a renamed character's old row into its new one (history,
parties, profit, photos). It checks `RENAME_CHECK_LIMIT` characters per run
(300). After deploying it, run it once by hand with a higher limit to work
through renames that piled up before (`RENAME_CHECK_LIMIT=5000 node
dist/index.js renames`, about one request per second). `backfill`
is manual: run it once after deploying the snapshot-cycle migration
(`node dist/index.js backfill`, add `BACKFILL_ALL=1` to rewrite all history).
`SEED_WORLDS=Antica,Secura` limits a seed run to some worlds, for re-running
a failed world by hand.

If TibiaData `/worlds` fails after retries, the seed uses the names stored in
the `World` table and emits `cron_seed_worlds_fallback`. If that table is
empty, the seed still fails. A partial seed continues to `rankings`,
`achievements` and `pet-feed` only when `worldsFailed` is 0, at most 6 worlds
are partial and at most 9 highscore pages failed; the command still exits 1
and `cron_job_failed` still fires, now with `partialWorlds` and `pageFailures`
(HTTP status or timeout). A deploy that kills the container sends SIGTERM:
the in-flight job is recorded as `cron_job_interrupted` and PostHog is flushed
before the process exits.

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
| Cron failed/partial run | Any `error`, `returned_failure`, `partial_failure`, `interrupted`, or non-zero exit |

Record the final destination names and perform a test delivery before declaring
the alert setup complete. Threshold changes require a runbook update so Coolify
and this repository remain synchronized.

## Deployment checklist

- Check `/api/health` externally and `/api/ready` against the deployment database.
- Confirm the five Coolify schedules and their `--berlin-hours` flags.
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

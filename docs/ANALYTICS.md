# Product analytics

PostHog is where TibiaRise measures use. This page says what is sent, from
where, under which consent, and how to add an event. The reasoning and the
decisions behind it are in the audit that led to this setup (see
`NEXT-STEPS.md`).

## Consent

- The browser sends nothing, and loads nothing from PostHog, until the visitor
  accepts analytics cookies. A visitor who declines is never contacted.
- Signed-in people have their choice copied to `User.analyticsConsent`
  (`PATCH /api/user/analytics`). Events the **server** sends are only for
  accounts where it is `true`. Unknown counts as no.
- The cron's daily snapshot holds counts only, no person, and needs no consent.
- Anyone can withdraw from the cookie preferences in the footer; the browser
  stops at once and the account flag follows on the next visit.

## What leaves, and what never does

- One id per person, derived from the email with a secret (`analyticsId` in
  `lib/analytics-traits.ts`): the same in the browser and on the server.
- Every URL is sanitized by `lib/analytics-url.ts` before it is sent: names,
  invite codes, room codes and overlay tokens become `:name`, `:code`, `:token`,
  and only `utm_*` survives in a query string. Add a template there when a
  route gets a new private segment.
- No event carries an email, a character name or a token.

## Where events come from

| Source | Events | Code |
| --- | --- | --- |
| Browser | `$pageview`, product events such as `tool_used`, `share_action`, `character_searched`, `overlay_*`, `pet_*` | `lib/analytics.ts` (`AnalyticsEvents`) |
| Server, per request | `verification_started`, `verification_failed`, `party_joined`, `party_drop_added`, `hunt_logged` | `lib/analytics-server.ts`, call `trackServer` |
| Server, once per day | `companion_active_day`, `companion_first_event`, `overlay_active_day` | `domains/analytics/activity.ts`, table `ProductActiveDay` |
| Cron, once per day | `product_daily_snapshot` (totals from the database) | `apps/cron/src/product-snapshot.ts` |

Every browser event carries `surface` (`site`, `dashboard` or `studio`);
server events carry `surface` and `origin: "server"`.

`tool_used` means: once per page load, when the tool produced something.

## Adding an event

1. Write the question the event answers and the chart that will show it. No
   question, no event.
2. Browser: add it to `AnalyticsEvents` and call `track`. Server: add it to
   `ServerEvents` in `domains/analytics/server-events.ts` and call
   `trackServer(userId | { email }, event, props)`.
3. Names are `object_action` in snake_case, properties are coarse facts.
4. Put the chart on one of the five "TibiaRise ·" dashboards in PostHog.

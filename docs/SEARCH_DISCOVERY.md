# Search and AI discovery runbook

This runbook owns the production checks for sitemap discovery, IndexNow,
traditional search traffic, and referrals from AI-powered search. Record every
verification with environment, release, timestamp, operator, evidence link, and
follow-up owner. Never paste IndexNow keys, authentication cookies, user data, or
raw query strings into tickets or logs.

## IndexNow configuration and rotation

Configure these server-only variables in both the web and cron runtimes:

| Variable | Requirement |
| --- | --- |
| `INDEXNOW_KEY` | Random 8–128 character value containing only letters, numbers, and dashes. Never use a `NEXT_PUBLIC_` prefix. |
| `INDEXNOW_ENDPOINT` | Optional HTTPS endpoint; defaults to `https://api.indexnow.org/indexnow`. |
| `INDEXNOW_SITE_URL` | Optional HTTPS origin; defaults to `https://tibiarise.app`. |

With a valid key, `https://tibiarise.app/indexnow-key.txt` returns only the key
and an `X-Robots-Tag: noindex, nofollow` header. Without valid configuration it
returns 404 and notifications are skipped. To rotate, deploy the new key to web
and cron together, confirm the key URL, trigger one eligible character update,
and check the sanitized `indexnow.*` events. The notification payload is capped
at 10,000 canonical URLs and retries transient failures at most three times.

## Google Search Console

1. Verify the domain property through the approved DNS method and grant least-
   privilege access to the product owner and operator.
2. Submit `https://tibiarise.app/sitemap.xml` under **Sitemaps**. Confirm the
   index and every referenced partition return HTTP 200 as XML.
3. Inspect one static URL and one eligible character URL in each locale. Confirm
   the selected canonical equals the declared canonical and the page is allowed
   to index.
4. After deployment, request validation only for regressions that were actually
   fixed. Do not repeatedly request indexing as a substitute for crawlability.
5. Weekly, export Page indexing and Performance data and attach the dated report
   to the SEO rollout record.

## Bing Webmaster Tools

1. Verify the same domain, then submit `https://tibiarise.app/sitemap.xml` under
   **Sitemaps** and confirm every partition is discovered.
2. Use URL Inspection on representative static and eligible character pages in
   en, pt, and es. Check canonical, crawl permission, last crawl, and HTTP status.
3. Open the IndexNow report after a controlled eligible update. Correlate its
   timestamp with the sanitized `indexnow.*` application event; HTTP 200/202
   means accepted for processing, not guaranteed indexing.
4. Review crawl errors and, where available, AI Performance each week.

## CDN, WAF, and crawler access

For Googlebot, Bingbot, and OAI-SearchBot, inspect CDN/WAF and origin access logs
for `/robots.txt`, `/sitemap.xml`, sitemap partitions, and representative pages.
Do not trust the user-agent alone when changing allow/block rules: validate the
published IP ranges and reverse/forward DNS according to each provider's current
official procedure. Never create a blanket bypass that skips rate limits,
authentication, or exploit protections.

For each bot, record:

- request timestamp, method, sanitized path, status, cache result, response time,
  edge action, user-agent category, and verified-bot result;
- whether robots, sitemap partitions, static HTML, and eligible character pages
  are reachable without cookies or JavaScript;
- unexpected 401/403/429/5xx responses, redirect loops, canonical mismatches, or
  abnormal latency, with a linked incident or owner.

Retain aggregated bot access metrics under the existing log-retention policy.
Do not retain raw IP addresses or query strings longer than operationally needed.

## Minimum weekly scorecard

Track by locale and compare with the pre-rollout baseline:

| Area | Minimum metrics |
| --- | --- |
| Index coverage | Valid indexed URLs, submitted-versus-indexed URLs, excluded URLs by reason, and discovered/crawled-not-indexed trends |
| Search demand | Impressions, clicks, CTR, average position, and top queries/pages from Google and Bing |
| Landing quality | Organic sessions and conversions by landing page and locale |
| Crawl health | Requests by verified bot, 2xx/3xx/4xx/5xx/429 rates, latency, sitemap fetch errors, and robots denials |
| IndexNow | Submitted URL count, accepted batches, retries, terminal failures, and time to next crawl |
| AI discovery | Sessions and landing pages attributed to known AI-search referrers, including ChatGPT/OpenAI, Copilot/Bing, Perplexity, and Gemini/Google surfaces when a referrer is available |

Referral attribution is directional: privacy controls, apps, and browser policies
may omit or rewrite referrers. Keep an explicit “direct/unknown” bucket and do
not claim citations or rankings from referral traffic alone.

## Post-deploy checklist

- [ ] Production build and `npm run test:seo` pass for the deployed release.
- [ ] Representative pages return useful initial HTML without client JavaScript.
- [ ] Indexable pages have self-referencing canonical and reciprocal en/pt/es/
      x-default hreflang; noindex pages do not enter the sitemap.
- [ ] Robots directives and `robots.txt` agree; private, internal, thin, missing,
      and temporary resources remain excluded.
- [ ] Open Graph and JSON-LD parse successfully and match visible content.
- [ ] `/sitemap.xml`, the static partition, and first/last character partitions
      return 200; an out-of-range partition returns 404; sampled lastmod values
      match real content changes.
- [ ] The IndexNow key endpoint is reachable only when configured, a controlled
      eligible update is accepted, and no key or personal data appears in logs.
- [ ] Google Search Console and Bing Webmaster Tools show the sitemap without a
      new fetch or parsing error.
- [ ] Googlebot, Bingbot, and OAI-SearchBot checks show no unintended CDN/WAF
      block, challenge, or rate-limit regression.
- [ ] The weekly scorecard dashboard/report has an owner, baseline, cadence, and
      alert destination for crawl errors and terminal IndexNow failures.

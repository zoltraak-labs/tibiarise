## What changed

<!-- One or two sentences. -->

## Request budget

<!--
Fill this in when the change adds or changes anything that runs on its own:
polling, heartbeats, retries, crons, ISR/revalidate, sitemaps, prefetching,
SSE/WebSockets, or a desktop/overlay client calling the site.
Delete the section otherwise.
-->

| Caller | Route | Every | Requests per user per hour | At 50 users × 4 h/day | Each request does |
| --- | --- | --- | --- | --- | --- |
| | | | | | |

- [ ] It stops when nobody looks at the result (window hidden, feature off).
- [ ] It backs off on errors and obeys `Retry-After`.
- [ ] The server can slow it down or stop it without a client release.
- [ ] Desktop clients: the interval comes from the server, not a constant.

## How it was tested

<!-- Commands run, what was checked by hand. -->

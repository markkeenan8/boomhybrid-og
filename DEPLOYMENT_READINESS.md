# BOOM Hybrid autonomous agent: deployment readiness

**Status: NOT READY FOR PRODUCTION ACTIVATION.** The local development phase is implemented on branch `codex/autonomous-agent-phase-1`. Existing Make.com production automation has not been edited, disabled, or replaced. No public post was sent, no production credential was used, and no service was deployed.

## What is implemented

- Provider-agnostic structured content generation for strength, hybrid, HYROX, conditioning, endurance, education and challenge content.
- An OpenAI Chat Completions adapter that reads a runtime key/model, requests JSON output, returns token-usage metadata and classifies retryable errors. It has not been configured or called against OpenAI.
- A JSON content contract, reviewed movement/equipment allow-list, dose, load, duration, difficulty and programming checks, and repeated-content screening.
- Separate render plans for single-image, carousel and Reel-script output. The existing `api/og.js` route remains unchanged; this phase does not yet render a full multi-image carousel.
- Metric normalisation for reach, views, likes, comments, saves, shares, profile visits, follows and reach-based engagement rate, with content attribution and consistent seven-day windows.
- Baseline summaries, minimum-sample experiment evaluation, bounded content-selection adjustments and weekly Markdown reports with explicit caveats.
- A provider-adapter pipeline contract for rendering, Telegram, Buffer, Instagram verification and analytics; schedule, retries, stable idempotency keys, budget guard and emergency-stop checks.
- Representative JSON examples in `samples/` and automated tests using local fixtures and mock service adapters.

## Verification performed

`npm test` passed on the development branch: 18 named test cases across 4 files, 0 failing. Coverage includes:

- All seven content types and validation rejection cases.
- Carousel render-plan structure, generated JSON parsing and duplicate detection.
- Metric normalisation, baseline insufficiency, weekly report output and experiment minimum sample rules.
- Scheduled-run predicate, dry-run suppression, mocked full pipeline through render/Telegram/Buffer/Instagram/analytics, duplicate prevention, emergency stop, budget guard and transient/permanent retry behaviour.
- OpenAI request structure, explicit model/key configuration, token usage handling and safe transient-error classification, all using a mocked fetch implementation.

These are local unit/integration tests with mocked providers. They do not prove Vercel image output, Make scheduling, Telegram delivery, Buffer queueing, Meta publication, live analytics availability, live rate limits, or recovery after a real provider timeout.

## Production blockers and dependencies

1. **Provider implementation:** The OpenAI adapter is local code only. No live generation, storage, rendering, Telegram, Buffer, Meta or analytics adapters have been connected. No credentials or authorised sandbox account details are available in this repository.
2. **Persistence:** The pipeline depends on a state adapter for unique idempotency keys and run reconciliation. No database or Make Data Store implementation is included. Do not claim durable duplicate prevention until this is connected and tested.
3. **Rendering:** The current Vercel endpoint produces one image. Carousel slide assets, storage/URLs and Buffer multi-asset mapping need an implementation and visual review. Reel scripts are content drafts, not rendered or published video.
4. **Metric coverage:** Buffer/Meta field availability and per-post attribution must be confirmed from authorised API responses. Profile visits and follows may be aggregate account metrics rather than attributable to a post; preserve nulls rather than fabricate attribution.
5. **Cost control:** `MonthlyBudget` counts abstract units, not dollars. Configure a real monthly USD ceiling and provider-side limits using current approved spend before enabling model/API calls. This change authorises no new spend.
6. **Operating policy:** Confirm the existing Buffer schedule, approved four-post weekly cap, current queue treatment, retry reconciliation, stop procedure and account permissions in a reviewable deployment change.
7. **Security/observability:** Add secret-store references, redacted production logs, alerts and an operator-visible emergency stop. Do not put credentials into Git or the Make export.

## Required production verification before activation

Run these checks in an isolated authorised sandbox or staging account. Keep the existing Make scenario as the production publisher until every relevant check passes:

1. Confirm the deployment target, account, Buffer channel, token scopes, Meta account status, data retention and authorised metric fields.
2. Verify schedule and time-zone behavior, the weekly cap, emergency stop and no-run behavior when state or budget is unavailable.
3. Generate examples across all content types; review invalid-output rejection and exercise catalogue coverage with a qualified training reviewer.
4. Render and inspect single-image and all carousel slide assets at Instagram dimensions; verify contrast, cropping, font/asset licensing and accessibility.
5. Test Telegram delivery, Buffer draft/queue behavior and Meta status reconciliation with test destinations or provider-supported sandbox modes. Do not use the public account for test posts.
6. Simulate 429, 5xx, timeouts before and after provider acceptance, malformed metrics and ambiguous publish state. Confirm retries reconcile by idempotency key and never duplicate a post.
7. Verify analytics snapshots at identical time windows, null handling, attribution fields and baseline/report generation.
8. Enforce a measured spend ceiling, request limits and alerts. Confirm the manual emergency stop prevents any further outbound action.
9. Run the full 30-day dry-run schedule, inspect generated drafts/reports, and keep Make as the live publishing workflow during this period.
10. Present exact diff, affected services, permissions, expected monthly cost, monitoring, test evidence and rollback to the owner for production approval before switching publishing routes.

## Operating instructions for development dry-run

1. Use Node.js 20 or newer. This phase uses Node built-in test APIs and does not add runtime packages.
2. Run `npm test` from the repository root.
3. Use `samples/representative-content.json` as local fixtures; never treat them as approved posts.
4. Call `runPipeline` with `dryRun: true` to validate and inspect the stage plan. This mode must not call provider adapters.
5. For sandbox integration checks, inject only mock or provider-sanctioned test adapters and a test state store. Never point those tests at `@boomhybrid` production destinations.
6. Provide an explicit policy, durable state, budget adapter and emergency-stop state before considering an actual publish call. Missing or uncertain state must fail closed.

## Rollback plan

- This branch is additive and does not change the Make.com scenario or deployed Vercel route. Before merge/deployment, preserve the current Make scenario export and current Vercel deployment identifier in the approved change record.
- If local implementation checks fail, switch back to the prior branch; no production rollback is needed.
- If a future approved staging deployment fails, disable its schedule and revert the deployment to the recorded Vercel version. Keep Make as the only production publishing route.
- If a future approved publishing cutover causes duplicate, unsafe or misrouted content, invoke the manual emergency stop, pause the new Buffer queue/agent, reconcile provider post IDs before retrying, and return publishing to the unchanged Make workflow. Delete public content only through owner account control and record the incident.

## Acceptance decision

The development phase is ready for code review and sandbox integration work. Production activation is **not approved by this report** and remains blocked until the external adapters, real persistence, carousel rendering, verified analytics, real-dollar caps, sandbox end-to-end evidence and a concrete deployment/rollback review are complete.

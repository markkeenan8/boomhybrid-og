# Make runbook: 30-day Claude content pilot

**Status:** Pilot copy tested and stopped. The production scenario remains unchanged and active. The pilot copy is inactive and contains no Telegram or Buffer module.

**Validator connection status:** A protected `/api/validate` endpoint and local tests are prepared in `api/validate.js` and `test/validate-api.test.js`. The Make pilot's current Claude prompt now emits the structured content object the validator expects. The endpoint is not deployed and Make has not been edited; see [VALIDATOR_CONNECTION.md](./VALIDATOR_CONNECTION.md) for the exact proposed Preview connection, cost impact, acceptance checks, and rollback.

## Make pilot execution record

- Created `boomhybrid_claude_4x_week_pilot` as a separate, on-demand scenario. It contains the existing Claude HTTP request and JSON parser only. The original `boomhybrid_daily_posts` remains active.
- Ran four content-only generations. The first three returned parseable JSON, but omitted duration/equipment and combined similar high-fatigue lifts; one caption made an unsupported injury-protection claim.
- Updated the pilot prompt to request structured workout fields, type-specific hooks and CTAs, 40–80 caption words before 3–5 targeted hashtags, and a deterministic text layout for the existing branded image. The fourth output had a useful squat hook and a varied CTA, but was rejected by the local validator because equipment omitted the squat rack and clear floor space, and a plank was prescribed as one rep rather than time.
- Added type-specific workout templates and deterministic checks in `src/content/validate.js`. They check the reviewed exercise catalogue, required equipment, duration, difficulty, dose, rest, movement-pattern balance, high-fatigue stacking, caption structure, hashtags, and the 250-character rendered image limit. The existing Vercel renderer remains unchanged, so its background, header, fonts, colours and layout stay consistent.
- The Make account is on the Free plan. Make Code is paid-plan only, so the validator is tested in the BOOM repository but is not installed in the Make scenario. As a result, it does not yet block a live Make run.
- Stopped the pilot copy after the failed checks. It is inactive, has no automatic schedule, and cannot send Telegram messages or queue Buffer posts. No Instagram content was published by the pilot.
- The four test runs used 8 Make credits (usage units, not a monetary amount). The Anthropic billing amount is not visible from Make here.
- **Next action:** keep the pilot out of publishing until the local validator is connected to the workflow through an approved no-new-subscription path, or a separate explicit manual gate is chosen. Any Vercel deployment would need its own review and approval. Before any live schedule or Buffer route is enabled, confirm the destination is `@boomhybrid`, the four-day cadence and schedule, the Claude/API cost ceiling, and the rollback sequence.

## What this pilot does

Keep Claude and the current Make → Vercel → Buffer → Instagram route. The proposal is four posts per week for 30 days, with the existing image renderer and a fixed visual identity. Use a concise, specific hook, a useful coaching point, one CTA chosen for the content type, and 3–5 relevant hashtags. Do not add OpenAI, a subscription, a carousel renderer, or a new publishing route.

This first version is a simple before/after pilot, not an A/B test. It changes cadence and the content prompt together, so any performance difference will be directional and cannot show which change caused it.

## Baseline to record before starting

Buffer reported 14 posts from 14–28 December 2026: total reach 85, median reach 6.5 per post, 119 views, one like, and zero comments, saves, shares, or post-attributed follows. Aggregate engagement rate was 1.18%. Treat this as a small baseline; compare per-post metrics over the same seven-day window, not total monthly reach.

## Exact Make actions

### A. Make a safe copy

1. Open Make and go to **Scenarios**.
2. Find `boomhybrid_daily_posts`.
3. Use **Duplicate/Clone** and name the copy `boomhybrid_claude_4x_week_pilot`.
4. Leave the copy's schedule **off**. Do not edit or disable the original Claude scenario.

### B. Change only the prompt in the copy

5. Open the copied scenario in the editor.
6. Open module **2**, the HTTP request to Anthropic.
7. Leave its URL, Claude model, headers/credential, response parsing, and HTTP settings unchanged.
8. Replace only the prompt text inside the request body's user message with the prompt below. Keep the JSON response format and the two output fields `image_text` and `caption`.
9. Leave module **10**'s JSON Parse mapping as `{{2.data.content[].text}}`.
10. For this first test, disable module **3** (Telegram) and module **7** (Buffer) in the copied scenario. Module 7 contains the Buffer queue request and the Vercel image URL. This prevents the test run from messaging or queuing a public post.

### C. Test content and rendering without publishing

11. Click **Run once** on the copied scenario while its schedule is off.
12. Inspect module 2's response and module 10's parsed output. Confirm:
    - valid JSON with exactly `image_text` and `caption`;
    - `image_text` is at most 250 characters, has a title on line 1, and one item per line;
    - caption is no more than 50 words before hashtags and ends with exactly five relevant hashtags;
    - workout duration, movements, equipment, reps/times, and rest are coherent.
13. If output fails a check, edit the prompt in the copied module 2 and rerun. Do not enable modules 3 or 7 for this test.
14. To preview the existing single-image renderer, use the Vercel URL pattern already in module 7 with the parsed `image_text` URL-encoded. Do not send this test through Buffer.

### D. Configure the pilot schedule after approval

15. Once the copy passes the content test, set the copied Make scenario to run **Monday, Wednesday, Friday, and Sunday**, at the current run time. Use the schedule's `Europe/London` timezone if that is the scenario's current timezone. Keep Buffer queue slots unchanged.
16. Re-enable module 3 only if its Telegram destination is the intended internal channel. Re-enable module 7 only after the production change is approved and the copied scenario is confirmed to target the existing `@boomhybrid` Buffer channel.
17. Keep the original Claude scenario available but switched off before enabling the pilot copy. There must be one active publisher, not both scenarios.

**Approval boundary:** Steps 15–17 change a live publishing schedule/route. Do not perform them until the owner approves the exact scenario copy, four-day schedule, affected Instagram/Buffer destination, existing Claude/API cost, and rollback described below. The current approval allows up to four posts weekly but also says the existing queue cadence must not be changed; this pilot schedule change is a separate production change.

## Prompt for copied module 2

Replace only the existing prompt text with this. Make's current `formatDate` interpolation is retained.

```text
Today is {{formatDate(now; "dddd")}}. Create one original BOOM Hybrid Instagram feed post for this content job:
Monday: strength or hybrid workout.
Wednesday: conditioning/endurance education or a short engine session.
Friday: HYROX/functional workout.
Sunday: mobility, recovery or a manageable community challenge.

Use a specific, truthful title that explains the session or cue. Avoid a generic weekday-only title when a useful description fits. Do not promise results.

Return image_text as the title plus the workout or teaching points for one 1080 x 1350 image. Maximum 250 characters. Put a literal \\n between every line. Line 1 is the title only. Each exercise or cue goes on its own line; never put two exercises on one line. For workouts, include clear reps/times, feasible equipment, and sensible rest or pacing where useful. Keep total work realistic for the stated duration.

Write a concise caption in UK English, maximum 50 words before hashtags. Give one practical training cue or explanation without repeating the full image text. End with exactly this CTA: "Save this for your next training session." Then add exactly five relevant fitness hashtags. No emojis, fake urgency, shame, filler, guaranteed outcomes, or unsupported medical/injury claims. Do not present one generic heart-rate range as Zone 2 for everyone.

Return ONLY valid JSON, no Markdown or code fences, with exactly this shape:
{"image_text":"title\\nline 2\\nline 3","caption":"caption text and five hashtags"}
```

## 30-day measurement

18. Keep a simple log with post date, content job, post ID, seven-day reach, views, likes, comments, saves, shares, and follows where Buffer reports them.
19. At each weekly review, use Buffer's read-only post metrics and ask Codex to summarize the week. Codex does not need an OpenAI API key for this analysis.
20. At day 30, wait seven days for the final posts to mature, then compare the pilot's **median seven-day reach per post** and saves/shares per 100 reach against the baseline. Report comments and follows separately. If most deeper-action metrics are still zero or the data is incomplete, report inconclusive; do not claim the prompt caused a change.

## Rollback

If the copy generates invalid or poor content, leave it disabled and continue with the original scenario. If an approved live pilot has failures, stop the pilot copy, verify it is no longer publishing, and restore the original Claude scenario. Do not run both scenarios at once. Existing Buffer-queued posts are separate; inspect the queue before removing or rescheduling anything.

## Scope limitations

The current Vercel route renders a single image. This pilot does not automate carousels or Reels. Module 10 validates JSON syntax only; it is not a deterministic workout safety validator. Module 7 queues via Buffer but the export has no separate final-publication reconciliation or analytics feedback module. These controls are not added by this pilot.

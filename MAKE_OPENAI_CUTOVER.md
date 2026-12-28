# Make.com OpenAI cutover draft

This document is based on the Make export already pasted in this conversation. It is **not** a live scenario edit. The Make control connector is not available in this workspace, no OpenAI API key/model has been configured, and no API call has been made.

## Target flow

```text
Make schedule
  -> Make HTTP request to OpenAI Chat Completions (replaces Anthropic request)
  -> Make JSON parser (reads first choice message content)
  -> Telegram message (existing module)
  -> Make Buffer GraphQL request (existing module)
  -> Buffer fetches the existing Vercel image URL and publishes to Instagram
  -> analytics/reconciliation (not yet wired in the current Make export)
```

Make remains the scheduler and orchestrator. OpenAI is the model endpoint called by Make. The development `src/providers/openai.js` is an adapter for the modular application; the current Make route would call OpenAI directly and does not execute that JavaScript module.

## Mapping from the supplied export

| Export module | Current role | Planned treatment |
|---|---|---|
| `2` — `http:MakeRequest` | POST to Anthropic Messages API | Replace endpoint/body with OpenAI Chat Completions; move the API key into Make's secure connection. Keep the same content prompt and request JSON output. |
| `10` — `json:ParseJSON` | Parses `{{2.data.content[].text}}` | Change its input to the first OpenAI choice's `message.content` field. In Make's mapper, select module 2 → data → choices → first item → message → content; confirm the generated mapping in a draft run. |
| `3` — `telegram:SendReplyMessage` | Sends `image_text` and `caption` to the configured Telegram chat | No change to the module mapping. In tests, use a non-production Telegram chat or disable this module. |
| `7` — `http:MakeRequest` | Buffer GraphQL `createPost`; image URL points to the existing Vercel `/api/og` endpoint | No change for the provider switch. Keep disabled during OpenAI mapping tests. Vercel is requested through the image URL in Buffer's payload, not through a separate module in this export. |

The exported flow order is module 2 → 10 → 3 → 7. The Buffer `createPost` call queues the Instagram post; it does not by itself verify final Instagram publication. The supplied export has no separate publication reconciliation or analytics collection module.

## Change to prepare in Make

In the current scenario, replace the Anthropic HTTP request module with an HTTP `POST` to:

```text
https://api.openai.com/v1/chat/completions
```

Configure the credential in Make's encrypted connection/secret UI, not in the body or a pasted export:

```text
Authorization: Bearer <Make secret reference>
Content-Type: application/json
```

Use a selected, cost-reviewed model stored as a Make variable/connection setting. No default model is prescribed here because availability and price must be checked against the BOOM Hybrid API account and approved spend ceiling before use.

Request shape for replacement module 2 (insert the existing prompt from module 2 in `messages[0].content`; preserve its date interpolation and content rules, and use Make's structured JSON body editor so quoting remains valid):

```json
{
  "model": "<approved model name>",
  "max_completion_tokens": 1200,
  "response_format": { "type": "json_object" },
  "messages": [
    { "role": "user", "content": "<existing BOOM Hybrid content prompt>" }
  ]
}
```

Keep HTTP response parsing on. Make's parsed result should expose `choices[0].message.content` (the Make mapper may show its first array item as index `1`). Map that text into the existing JSON Parse module, then preserve the current downstream mappings for Telegram and Buffer. Run one non-publishing request to verify the exact Make field path before activating any scenario.

## Required verification and rollback

1. In a non-production copy or Make's supported draft/test mode, validate the OpenAI response shape, JSON parser mapping and current prompt requirements.
2. Verify output with representative workouts, invalid output, API error, rate-limit and timeout responses. Confirm the scenario cannot reach Buffer during these tests.
3. Compare model quality and actual token usage to Claude on the same fixed sample set. Set and verify an approved monthly dollar limit and alerts before any scheduled OpenAI call.
4. Confirm Make's downstream Vercel image URL and Buffer response behavior. Keep Instagram publishing disabled in sandbox tests.
5. For any live cutover, record the exact scenario/version, model and budget, connection/scope, test evidence, and rollback. Rollback means restore the saved Anthropic module and mappings, then confirm the existing scenario is enabled exactly once.

Until those steps are complete, leave the current Claude module and live workflow unchanged. The existing scenario has no deterministic fitness validator, persistent duplicate ledger, analytics feedback loop, or real emergency-stop implementation; this cutover alone does not provide those features.

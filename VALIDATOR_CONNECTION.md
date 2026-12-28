# Pilot validator connection

## Prepared locally

`POST /api/validate` runs the existing deterministic Instagram content checks. It accepts the parsed content object from Make and returns either:

- `200` with `{ "valid": true, "image_text": "...", "content": { ... } }` for content that passes; or
- `422` with `{ "valid": false, "errors": [...] }` for rejected content.

Requests require the `x-boom-validator-key` header to match the Vercel environment variable `BOOM_VALIDATOR_SECRET`. The route rejects other methods, missing configuration, unauthorized calls, and bodies over 32 KB. It does not log the submitted content or the key. The route and its local tests are ready; no Vercel environment variable, deployment, or Make configuration has been changed.

## Proposed connection

1. Deploy this branch to a Vercel **Preview** environment first, with `BOOM_VALIDATOR_SECRET` set only for Preview.
2. Add one HTTP POST module immediately after Make's JSON Parse module (module 10) in the inactive `boomhybrid_claude_4x_week_pilot` scenario. Send the parsed JSON content object to `/api/validate`, set the secret header using a stored Make connection/secret, and leave publishing modules absent.
3. Configure Make to parse the validator response and record whether it returned `valid: true`; a rejected draft must not be passed downstream. Run representative valid and deliberately invalid drafts and confirm the results in Make's execution inspector.
4. Only after Preview checks pass, propose a production deployment and production endpoint URL as a separate approval step. This connection does not add Buffer or publishing to the pilot.

## Cost and permission impact

- No new subscription is proposed. The Vercel project and existing Make account are reused.
- Each Make run would use one additional Make operation for the HTTP request (currently 8 credits were used across four pilot generations; a validation call would add approximately one operation to each run). Make credits are usage units, not a monetary price.
- Vercel function usage and the account's billing tier could not be verified from the connected project information. Do not deploy until the owner confirms that the Preview and production use fit the existing plan with no new spend.
- The endpoint grants no Instagram, Buffer, or publishing permission. Its key only authorizes content validation.

## Acceptance checks

- A valid representative workout returns `200`, `valid: true`, and rendered text at or below the existing 250-character image limit.
- A draft with missing equipment or an invalid time/repetition prescription is rejected and cannot continue to any publishing module.
- Missing/wrong secret, unsupported methods, and oversized payloads are rejected.
- The Make pilot remains on-demand and has no Buffer or Instagram publishing module during these checks.
- No key or content payload appears in logs or shared output.

## Rollback

Remove the validator HTTP module from the inactive pilot and delete/revoke its Make-side secret. Remove `BOOM_VALIDATOR_SECRET` from Vercel Preview. If a production version has later been approved, remove the secret and roll back to the last Vercel deployment without `/api/validate`; the current image route is independent of this endpoint.

## Approval needed before external changes

The local route and tests are complete. Connecting it requires a Vercel Preview deployment and secret, plus an edit to the Make pilot. Production use would then require a separate production deployment and secret. These external changes must wait until the owner approves the specific Vercel project, Preview/production targets, Make scenario, no-new-spend condition, and rollback above.

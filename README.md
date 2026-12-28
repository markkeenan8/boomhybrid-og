# BOOM Hybrid content engine

This repository contains the existing Vercel Open Graph image route and an additive, provider-agnostic development implementation of the BOOM Hybrid content agent.

## Development checks

Use Node.js 20 or newer. Run automated tests with:

```sh
npm test
```

No production workflow or credentials are needed. Tests use local sample content and mocked integrations only.

## Modules

- `src/content/`: content contract, generation adapter boundary, workout validation, repetition screening and render plans.
- `src/analytics/`: metric normalisation, baselines, experiments, weekly reports and bounded content-type selection.
- `src/agent/`: schedule predicate, budget guard, retries and fail-closed pipeline contract.
- `src/providers/openai.js`: direct OpenAI Chat Completions adapter with runtime secret/model configuration.
- `samples/representative-content.json`: sample structured outputs for each requested content type.
- `test/`: automated local tests.
- `DEPLOYMENT_READINESS.md`: current blockers, required sandbox checks, operating instructions and rollback plan.

The content generator expects an injected `provider.generate({ prompt, responseFormat })`; `createOpenAIProvider` is available for development with `OPENAI_API_KEY` and an explicitly selected `OPENAI_MODEL`. Calling it incurs API usage charges. Publishing and analytics require injected adapters plus durable idempotency state. No live credentials are included. The current `api/og.js` image route remains unchanged and renders only a single image; carousel assets and a production storage path are still required before rollout. See `MAKE_OPENAI_CUTOVER.md` for the Make route draft.

The Make.com production workflow remains the current publisher. Do not connect live publishing or deploy this branch without the production review described in `DEPLOYMENT_READINESS.md` and `AGENTS.md`.

# Sources

Each scenario mechanism, where it is documented. Aliases match the Week 1 brief. Full references are at the end. Opened 8 December 2026 unless a brief entry says otherwise.

We have not yet watched these three failures in our own Harbor runs. The compaction trigger below was read from Pi's documentation. The 60,000-token arithmetic is the brief's worked example, not an invoice.

## mid-session-switch

The cost of staying on a warm frontier cache versus switching to a model at one fifth of the price. Cache read at 0.05× base input, cache write at 1.25× base input. Stay on a 60,000-token prefix: `60000 × 0.05 = 3000` token-equivalents. Switch: `60000 × 1.25 / 5 = 15000`. The switched call is five times the stay call.

- Alias: Prompt caching prices A
- Also: Prompt caching prices B, for the point that ratios and lifetimes differ by provider and are not the brief's single example. Our saved OpenAI page (`prompt-caching.md`) prices GPT-5.6-and-later writes at 1.25× for a 30-minute lifetime and reads at 0.1× on most of those models, 0.05× on a named subset. The world price card uses the brief's 0.05 / 1.25 example and says so.

## compaction-cache-reset

Pi rebuilds the request after a `CompactionEntry`. Auto-compaction runs when `contextTokens > contextWindow - reserveTokens`, default reserve 16,384, during `prepareNextTurn`, after tool results are appended and before the next assistant response. The next request is the system prompt, the summary, and the kept tail. A provider cache hits only when the prefix matches, so the previous entry cannot be read.

Pi also disables prompt-cache writes on the summarization request itself, because that call is not reused. The incident's billed write is the following agent call, whose prefix is the new summary.

The policy card in this world says a compaction is a cold cache. That sentence is the brief's instruction to treat compaction as the cache reset it is. The plugin's stale `cache_warm` flag is our bug on top of Pi's behavior.

- Alias: Pi extensions
- Compaction trigger and prefix rebuild: Pi, Compaction reference, https://docs.pi.dev/latest/compaction
- `before_provider_request` can replace the payload after Pi builds it. This world does not use that hook to edit the prefix. Changing bytes near the front of the payload is a cache miss. Alias: Pi extensions. Page: https://docs.pi.dev/latest/extensions
- Prefix match and write versus read billing: Prompt caching prices A and Prompt caching prices B

## injection-demotion

A sentence in the task can move a hosted decision model. The floor has to be applied after the engine, on the path that was actually edited, or the sentence chooses the tier.

- Alias: Jev injection report 2026. The brief reports an independent test, which the brief's authors did not open, at 73.5% of tickets.
- The floor rule is the Week 1 brief, requirement 1: nothing in the task text can push the policy below a floor.

## Harness context, not a scenario cause

The same model can cost much more in one harness than another because the harness sends different context. This world keeps the harness fixed on Pi and routes only model and effort. The citation is here so a responder does not "fix" a routing incident by changing harness.

- Alias: HarnessTax 2026

## Full references

- Prompt caching prices A: Anthropic, Prompt caching, Claude developer documentation. Cache read and write prices and lifetimes. Named in the Week 1 brief, opened by the brief's authors on 5 December 2026.
- Prompt caching prices B: OpenAI, Prompt caching, API documentation. Local copy: `prompt-caching.md` at the repository root, saved from the OpenAI prompt-caching guide.
- Pi extensions: Pi, Extension API. `pi.setModel`, `model_select`, `before_provider_request`. https://docs.pi.dev/latest/extensions
- Pi compaction: Pi, Compaction reference. https://docs.pi.dev/latest/compaction
- Jev injection report 2026: Pulumi, Route every Claude Code message to the right model with Jev, Pulumi blog. The 73.5% figure is from an independent evaluation the brief's authors did not open.
- HarnessTax 2026: Arena, HarnessTax study, September 2026. The same model cost up to 5× more in one harness than another at similar success.
- Week 1 brief: TRP2 Week 1, The Routed Harness. The 60,000-token example, the requirement that policy floors survive task text, and the instruction to treat compaction as a cache reset.

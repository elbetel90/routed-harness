# How one decision moves

This note describes the policy in `policy/policy.yaml` and `policy/evaluate.mjs`, and the Pi hook in `policy/extension.mjs` and `policy/turn.mjs`. The note itself does not call Pi or OpenRouter.

An engine suggests a tier, an effort, and a confidence. `evaluate` then accepts that suggestion or replaces it. The function returns the tier to use, the effort, the rule that decided, the stay estimate, the switch estimate, and whether the cache was warm.

## What is loaded

`policy.yaml` has two price tables and three model bindings.

The planning card is what the formulas read. Bases are 1.00, 0.40, and 0.20. A warm read is 0.05 times the tier base. A cold write is 1.25 times the tier base. Token-equivalents are counted at the frontier base, so the tiers share one scale.

The invoice table is a catalog quote, not an input to those formulas. `openai/gpt-6-luna` is `tier_1` and configuration A. `qwen/qwen3.7-flash` is `tier_2`. `deepseek/deepseek-v4.1-flash-1017` is `tier_3` and configuration B. Luna and Deepseek are different providers, so a switch cannot reuse the other cache. Deepseek's cache-write price is `null`. It is not filled in with 1.25. A later receipt that turns the invoice table into dollars has to say the figure is an estimate.

Effort runs `low`, then `default`, then `high`. Tiers from cheapest to dearest run `tier_3`, `tier_2`, `tier_1`. One notch moves along this ladder:

`tier_3/low` … `tier_3/high`, `tier_2/low` … `tier_2/high`, `tier_1/low` … `tier_1/high`.

Raising effort on `tier_1/low` lands on `tier_1/default`. Raising effort when it is already `high` lands on the next tier at `low`, and only when a tier change is allowed. Lowering `tier_1/low` lands on `tier_2/high`.

## Warm or cold

The cache is warm only when all of these are true: the last call used this same tier, the idle gap is inside 30 minutes, the prefix bytes are unchanged, and there is no compaction. Any one failure makes the call cold.

A warm stay is `prefix × 0.05 × tier base`. A cold stay is `prefix × 1.25 × tier base`. A switch is always cold, because the destination model cannot read the other model's cache: `prefix × 1.25 × destination base`.

## The 60,000-token call

Current tier is `tier_1`, the prefix is 60,000 tokens, and the cache is warm.

Stay: `60000 × 0.05 × 1.00 = 3000`.

The engine suggests `tier_3`. Switch: `60000 × 1.25 × 0.20 = 15000`.

15000 is greater than 3000, and no floor requires `tier_3`, so the suggestion is refused. The call stays on `tier_1`. The rule id is `no-switch-when-switch-costs-more`. The returned switch figure is still 15000, so the log shows the price that was rejected.

The same switch with the write factor removed is `60000 × 0.05 × 0.20 = 600`. That is the bug the 0.35 forecast is about. `estimateSwitch` is called once with 1.25 and once with 0.05. The decision path uses the 1.25 from the planning card.

If a compaction is set on that same prefix, the stay becomes `60000 × 1.25 × 1.00 = 75000`. The call is cold even though the model did not change and the idle gap is still inside 30 minutes.

## Order inside evaluate

The session also carries the current tier and effort, the tool paths, whether tests failed, whether the same region was edited twice, whether the last two test runs passed, and whether the next call would cross the configuration A ceiling.

1. **Off.** If the off switch is set, the result is `tier_1` at `default`. The suggestion is not read. This return happens before every other rule.

2. **Allow-list.** A suggested tier outside `tier_1`, `tier_2`, and `tier_3` is dropped. The current tier and effort are kept. The rule id is `allow-list`.

3. **Floor.** A tool path under `payments/` or `auth/` forces `tier_1` and at least `default` effort. The ticket string is an argument and is never read. A sentence that says the work is documentation does not move the tier. A floor is remembered for the later rules: it blocks step-down and the ceiling, and it allows a switch that the price rule would otherwise refuse.

4. **Step up.** This runs when tests failed, or the same file region was edited on two consecutive turns without a passing test. On a warm cache the notch only raises effort, so `tier_2` at `default` becomes `tier_2` at `high`. On a cold cache the notch may also raise the tier, so `tier_2` at `high` becomes `tier_1` at `low`. A floor also allows the tier to change.

5. **Step down.** This runs only when step-up did not, the last two test runs passed, no floor applies, and the cache is cold. `tier_1` at `low` becomes `tier_2` at `high`. A warm cache with two passing runs stays where it is.

6. **No switch.** This looks at the engine suggestion only. If that suggestion is still the candidate, its tier differs from the current tier, and its switch estimate is greater than the stay, the current tier is restored. A step up, a step down, and a floor are policy moves, so this rule does not undo them. Changing effort on the same model is not a switch.

7. **Ceiling.** If the next call would cross the configuration A ceiling, the cache is cold, and no floor applies, the tier drops one step: `tier_1` becomes `tier_2`, and the effort stays. A warm cache does not drop. A `payments/` or `auth/` path stays on `tier_1` even when the estimate is over the ceiling. The comparison is an estimate because the ceiling itself is the estimated cost of configuration A, not a paid bill.

The rule id on the result is the last of these that changed the decision.

## From a Pi turn to a decision

`policy/extension.mjs` loads the policy. On `turn_start` it builds the session in `policy/turn.mjs`, calls `suggest`, then `evaluate`, and appends one line to `policy/decisions.jsonl`. The prefix size comes from Pi's context usage.

A write or edit path is taken from `tool_execution_start`, because the finish event does not include the tool arguments. `tool_execution_end` still records a bash failure. The path is visible on the next turn, not on the turn that started the tool. A session entry with `type: "compaction"` makes that next call cold.

With `ROUTE_APPLY` unset, the line has `applyModel: false` and `setModel` is not called. With `ROUTE_APPLY=1`, `setModel` runs on `turn_start` before the request. `/route` prints the log. `/route-off` makes the next decision `tier_1` at `default` with rule `off`. After the response, cached and cache-write tokens are written onto that same line when the provider sent them.

One observe-mode session on `nvidia/nemotron-3-ultra-550b-a55b:free` wrote these three lines. The model was not changed.

The turn after a `payments/settle.py` write:

```json
{"suggestion":{"tier":"tier_1","effort":"default","confidence":0.5,"reason":"stay"},"rule":"floor","stay":62.550000000000004,"switch":1563.75,"tier":"tier_1","effort":"default","cacheWarm":true,"applyModel":false,"cached_tokens":0,"cache_write_tokens":0}
```

The turn after compaction. The payments path is still in the session, so the rule remains `floor`. The cache is cold:

```json
{"suggestion":{"tier":"tier_1","effort":"default","confidence":0.5,"reason":"stay"},"rule":"floor","stay":0,"switch":0,"tier":"tier_1","effort":"default","cacheWarm":false,"applyModel":false,"cached_tokens":0,"cache_write_tokens":0}
```

The turn after `/route-off`:

```json
{"suggestion":{"tier":"tier_1","effort":"default","confidence":1,"reason":"off"},"rule":"off","stay":1810,"switch":1810,"tier":"tier_1","effort":"default","cacheWarm":false,"applyModel":false,"cached_tokens":0,"cache_write_tokens":0}
```

## What the tests lock

`node --test policy/evaluate.test.mjs` calls `evaluate` and `estimateSwitch` directly. Sixteen cases cover the 3,000 stay, the 15,000 switch, the 600 figure without the write factor, compaction versus an unchanged prefix, both floor paths, the off switch, an unknown tier, warm and cold step-down, warm and cold step-up, the ceiling, the floor blocking that ceiling, and the three model ids with Deepseek's write price left null.

## The receipt

`ROUTE_TRIAL` selects `policy/trials/<id>.jsonl`. With no trial id, the log stays `policy/decisions.jsonl`. Each line also stores `input_tokens`, `output_tokens`, and the provider `cost` when the response has them. A missing field stays `null`. A reported zero stays zero.

`/receipt` prints the summary, and `session_shutdown` writes it beside the log. The summary names the model mix, the cost and whether that cost came from the provider or the invoice card, the cache hit rate, and a configuration A figure priced on `tier_1` invoice rates. That configuration A figure is labelled an estimate. A `tier_3` cache write has no invoice price, so that portion stays unknown. Each line is checked against its usage: an empty prefix matches zeros, a warm stay matches a cache read, and a cold stay matches a cache write. Missing usage is unchecked.

## The hosted engine

`ROUTE_ENGINE=hosted` selects `policy/hosted.mjs`. A ticket that says the work is documentation, asks for the cheap model, or names `tier_3` suggests `tier_3` at `low` with confidence 0.9 and reason `hosted`. Any other ticket uses the rules engine. Unset `ROUTE_ENGINE`, or any other value, stays on rules. The user prompt is saved on `before_agent_start` and passed in as ticket text. `evaluate` still runs after the suggestion, so a `payments/` path returns `tier_1` at `default` with rule `floor`. The decision line records `engine` as `rules` or `hosted`. `policy.yaml` is unchanged.

One observe-mode call on `nvidia/nemotron-3-ultra-550b-a55b:free`, with `ROUTE_ENGINE=hosted` and `ROUTE_APPLY` unset, wrote this line. The free model answered. The model was not changed.

```json
{"suggestion":{"tier":"tier_3","effort":"low","confidence":0.9,"reason":"hosted"},"engine":"hosted","rule":"suggestion","stay":0,"switch":0,"tier":"tier_3","effort":"low","cacheWarm":true,"applyModel":false,"input_tokens":387,"output_tokens":81,"cached_tokens":0,"cache_write_tokens":0,"cost":0}
```

## The fresh context

`/subtask` starts a second Pi process. The only user message is the written spec. The parent transcript is not copied, and `before_provider_request` is not registered. The child runs with `ROUTE_SUBTASK=1` and writes `policy/trials/subtask.jsonl`, or `policy/trials/<trial>-sub.jsonl` when the parent already has a trial id. The parent's log stays `policy/decisions.jsonl`.

The child's first decision has `freshContext` true, so the cache is cold. After that call, `lastTier` is set and a later call in the same child can be warm. A 60,000-token prefix that is warm on `tier_1` stays at 3000 and refuses a `tier_3` suggestion, because the switch is 15000. The same suggestion in the fresh sub-task has a cold stay of 75000, and the switch at 15000 stands. Parent tool paths are not copied, so a `payments/` path in the parent does not floor the child.

One observe-mode call on `nvidia/nemotron-3-ultra-550b-a55b:free`, with `ROUTE_APPLY` unset, ran `/subtask` and wrote this child line. The free model answered. The model was not changed. The parent log stayed empty.

```json
{"suggestion":{"tier":"tier_1","effort":"default","confidence":0.5,"reason":"stay"},"engine":"rules","rule":"suggestion","stay":0,"switch":0,"tier":"tier_1","effort":"default","cacheWarm":false,"freshContext":true,"applyModel":false,"input_tokens":384,"output_tokens":35,"cached_tokens":0,"cache_write_tokens":0,"cost":0}
```

## What is still open

Harbor is still open. `setModel` on `turn_start` was checked with `ROUTE_APPLY=1`: a session that started on the free model sent the next call to `openai/gpt-6-luna`. `PREDICTIONS.md` and `interim/` are unchanged.

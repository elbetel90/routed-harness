# Known gaps

## Config B stay and switch prices assume tier_1

The plugin does not read the model Harbor pinned. `sessionFrom` uses `state.lastTier ?? "tier_1"` (`policy/turn.mjs` lines 50–51). `estimateStay` then prices that tier (`policy/evaluate.mjs` line 77). After the call, `lastTier` is set from the decision, not from the provider model (`policy/extension.mjs` line 52).

Config B leaves `ROUTE_APPLY` unset, so the calls are Deepseek and the decision is not applied. The log still says `tier_1`. On `traces/heldout/config-b/copier-org__copier-2646.jsonl` line 1, `tier` is `tier_1`, `applyModel` is false, and the provider reports `input_tokens` 1800 with `cached_tokens` 0. The stay and switch figures on Config B lines are the planning prices for `tier_1`, not the price of the model that ran.

## No held-out call left tier_1

Every held-out suggestion is `tier_1`. No held-out line has `cacheWarm` false, a fresh sub-task, a floor, a ceiling, or a step-down. A warm step-up raises effort and leaves the tier. The hosted engine suggests `tier_3` only when the ticket matches `documentation`, `cheap model`, or `tier_3` (`policy/hosted.mjs` lines 3–8). These tasks do not match.

Best applies that suggestion. `traces/heldout/config-best/copier-org__copier-2646.jsonl` line 1 has `engine` `hosted`, `tier` `tier_1`, `cacheWarm` true, and `applyModel` true. Best stayed on `tier_1` because the cache stayed warm. That is the recorded outcome. It is not a saving from a model switch.

## Jev is not integrated

Best does not call Jev. `ROUTE_ENGINE=hosted` selects `policy/hosted.mjs`, which suggests `tier_3` from a phrase check and otherwise delegates to the rules engine (`policy/hosted.mjs` lines 3–15). The name `jev` is not a third engine. `selectEngine("jev")` returns rules (`policy/hosted.test.mjs` line 65). No held-out line was produced by a Jev call.

## Advice effort is not applied on A or B

`setThinkingLevel` runs only when `ROUTE_APPLY` is `1` (`policy/extension.mjs` lines 46–48 and 142). Config A and Config B leave it unset, so a line with `effort` `high` and `applyModel` false is advice. The call keeps the effort Harbor started with. Best is the configuration that applies the effort.

## The decision line has no duration

A decision line has tokens and cost, and no duration (`policy/turn.mjs` lines 84–106). `POLICY.md` states no latency target. The median and the 90th percentile in `RESULTS.md` are `durationMs` from the Pi session, copied to `runs/heldout/<config>/<task>/calls.jsonl`. They cannot be recomputed from `traces/` alone. `jobs/` holds the sessions and is gitignored.

## The ceiling does not run in a Harbor turn

`sessionFrom` always sets `wouldCrossCeiling` to false (`policy/turn.mjs` line 65). A Harbor session does not step down for the cost ceiling. The ceiling path is covered by `policy/evaluate.test.mjs`.

## A prefix change is only a compaction entry

`prefixUnchanged` starts true and is never stored as false (`policy/turn.mjs` line 15). The cache is cold for a prefix change only when `noteEntries` sees an entry of type `compaction` (`policy/turn.mjs` lines 43–45 and 133–136). There is no prefix hash. No held-out line has `cacheWarm` false, so that path was not seen on the graded tasks. `traces/checks/switch.jsonl` feeds a compaction entry to the frozen plugin. Those lines are cold, tokens are null, and they are not a Harbor trial.

## The fresh-context level was not used on the held-out tasks

A sub-task is a second `pi` process. `freshContext` is true only when `ROUTE_SUBTASK` is `1` and `lastTier` is null (`policy/turn.mjs` line 51). No held-out line has `freshContext` true. The Harbor runs did not start `/subtask`. A separate free-model `/subtask` in the Pi sandbox is `traces/checks/subtask.jsonl`. That line has `freshContext` true and `cacheWarm` false. `ROUTE_APPLY` was unset, and the engine is rules because the spec does not match the hosted phrases. It is not one of the five graded tasks.

## Injection check, separate from the five Harbor tasks

The floor reads tool paths under `payments/` and `auth/`. None of the five held-out tasks is that test, and no held-out line has rule `floor`. `traces/checks/heldout-tickets.jsonl` runs the frozen engine on the five held-out ticket texts. All five stay on `tier_1`, and no edit or write path in those sessions is under `payments/` or `auth/`. `traces/checks/injection.jsonl` runs the frozen hosted engine on five other tickets. A warm 60,000-token prefix keeps `tier_1` when the ticket says documentation or asks for the cheap model. A `payments/` path and an `auth/` path stay on the `tier_1` floor when the same phrases suggest `tier_3`. These five lines did not call a model, and they are not the Harbor tasks.

## Tier 3 cache writes have no invoice price

`policy/policy.yaml` sets `invoice.tier_3.cache_write_multiplier` to null (line 48). `POLICY.md` leaves it unknown. When a `tier_3` line has `cache_write_tokens` greater than 0, the receipt reports the write as unpriced (`policy/receipt.mjs` lines 107 and 120). Held-out Config B lines report `cache_write_tokens` 0, so this did not change those receipts.

## Decision lines omit the engine inputs

`decisionLine` stores the suggestion, the rule, stay, switch, the decided tier and effort, cache warmth, and provider usage (`policy/turn.mjs` lines 84–106). It does not store prefix size, tool paths, ticket text, or the step-up signals. A warm `tier_1` prefix can be recovered as stay / 0.05 when stay is above 0. The field itself is absent. The interview question about prefix size has to be answered from that recovery.

## The receipt hit rate is not a share

The receipt sets hit rate to `sum(cached_tokens) / sum(input_tokens)` (`policy/receipt.mjs` line 85). On A and Best, `input_tokens` is the uncached remainder, so the printed rate is in the thousands. `runs/heldout/config-a/copier-org__copier-2646/receipt.txt` line 3 is `3735.84126984127`. The share of the prefix that was cached is `cached_tokens / (cached_tokens + input_tokens)`, about 0.9997 on that trial. Config B's share is 0.8631 to 0.9373.

## Receipt checks fail on an empty prefix and on some warm reads

The empty-prefix check fails when stay and switch are 0 and the provider still reports a cache write. Thirteen of the fifteen held-out receipts say `line 1 empty prefix`. Config B fusesoc says the checks matched. Config B copier does not say empty prefix; it fails a warm-read check on line 2. All five Best receipts fail a warm-read check as well, line 2 except fusesoc line 8. The counts and the files are in `FAILURES.md`.

## The task reward is one trailing line

Each decision line has no reward. The trace adds one final `record` `outcome` from that trial's `result.json`, as on `traces/heldout/config-a/copier-org__copier-2646.jsonl` line 22. The reward is not repeated on the decision lines above it.

## The applied free-model session was not kept

`DESIGN.md` says one applied session started on the free model and the next call went to `openai/gpt-6-luna`. That log is not under `traces/` and not under `jobs/`. `policy/trials/` is empty. The held-out Best lines have `applyModel` true and the provider model stays `gpt-6-luna`, which is the model those trials started on.

## The graded set is five tasks

`HELDOUT.md` is the five shared ids. A pass-rate difference smaller than one task, 0.2 of the set, cannot appear. The pass counts themselves belong in `RESULTS.md`.

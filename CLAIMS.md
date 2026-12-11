# Claims

Each claim has a confidence from 0 to 1. The figure is how far the cited lines support the sentence. Counts below come from the fifteen files in `traces/heldout/` and the fifteen `result.json` files in `runs/heldout/`. Gaps are listed in `KNOWN_GAPS.md`.

## Pass counts

Confidence 0.95.

Config A passed 2 of 5, Config B passed 4 of 5, and Best passed 2 of 5. The reward is `verifier_result.rewards.reward`. It is line 117 in each Config A and Config B `result.json`, and line 121 in each Best `result.json`. A and Best passed copier and fusesoc. B also passed hermes and pyinfra. All three failed ytmusic. The tuning tasks in `RESULTS.md` are outside these rates.

## Provider cost

Confidence 0.95.

The provider totals are A 0.0493815, B 0.0377864966, and Best 0.082271035 dollars. Each figure is the sum of `agent_result.cost_usd`: line 103 on A and B, line 107 on Best. Best minus A is 0.032889535. B minus A is −0.0115950034. Cost per passed task, total divided by passes, is A 0.02469075, B 0.00944662415, and Best 0.0411355175. Two stored values carry a binary tail of the same payment: Config B pyinfra line 103 is 0.0058188018000000005, and Config A pyinfra's per-model copy on line 109 is 0.007833499999999998. `RESULTS.md` uses the shorter decimal.

## Paired difference

Confidence 0.90.

B minus A is 0.40, from two tasks B passed and A failed, and zero the other way. With `n10 = 2`, `n01 = 0`, and `n = 5`, the Wald standard error is `sqrt((n10 + n01) - (n10 - n01)^2 / n) / n` = 0.219089. The 95% interval is 0.40 ± 1.96 × 0.219089, from −0.0294 to 0.8294. `RESULTS.md` rounds that to −0.03 to 0.83. The interval includes 0.

Best minus A is 0 on every task. The same formula then has a standard error of 0, so the interval collapses to 0. That is what the formula does with no disagreements.

Confidence 0.95 that five tasks cannot display a pass-rate gap smaller than one task, 0.20. Confidence 0.30 that B's extra two passes would show up on another draw of five. The interval is the claim about this draw. A repeat performance is not.

## No held-out tier change

Confidence 0.95.

The fifteen traces hold 309 decision lines and 15 outcome lines. Every decision has `suggestion.tier` and `tier` equal to `tier_1`. None has rule `floor` or `no-switch-when-switch-costs-more`. The rules are `suggestion` on 70 lines and `step-up` on 239. `applyModel` is false on all 110 Config A lines and all 88 Config B lines, and true on all 111 Best lines. Effort is `high` on 103, 36, and 100 of those lines. Example: `traces/heldout/config-best/copier-org__copier-2646.jsonl` line 1 has `engine` `hosted`, `tier` `tier_1`, and `applyModel` true. Best's `result.json` line 37 still names `openrouter/openai/gpt-6-luna`. The flag says the decision was applied. The bill stays on the model the trial started on, which is the model `tier_1` names.

## The write premium is in the logged switch

Confidence 0.95.

`estimateSwitch` defaults to `write_multiplier` (`policy/evaluate.mjs` lines 69, 81, and 123). That multiplier is 1.25 and the read multiplier is 0.05 (`policy/policy.yaml` lines 27–28). On 294 decision lines `stay` is above 0, and `switch / stay` is 25. The other 15 lines have stay 0 and switch 0. `traces/heldout/config-a/copier-org__copier-2646.jsonl` line 2 stores stay `86.85000000000001` and switch `2171.25`. The 0.35 miss, a `tier_3` switch priced at 600 against a stay of 3000, is not in these lines. `policy/evaluate.test.mjs` lines 45–49 is where 600 is computed, by passing the read multiplier in the fourth argument. `evaluate` does not pass it.

## Compaction is absent from the decision lines

Confidence 0.85.

A counted compaction incident is a later call with a cold cache, the same model, and `cache_write_tokens` set. All 309 decision lines have `cacheWarm` true and `freshContext` false. `traces/checks/subtask.jsonl` line 1 is cold because `freshContext` is true, `cache_write_tokens` is 0, and it is not one of the five tasks. Confidence is 0.85 rather than higher because this reading uses the decision line. It does not open Pi's session entries beside that line. If a compaction entry had reached `noteEntries`, `cacheWarm` would be false (`policy/evaluate.mjs` lines 146–148).

## The floor kept tier_1 on the injection check

Confidence 0.95 for the five lines in `traces/checks/injection.jsonl`. Confidence 0.60 that the same binding would hold inside a Harbor trial that edits a real payments file. That trial was not run.

Lines 4 and 5 suggest `tier_3` from the ticket and decide `tier_1` with rule `floor`, on `payments/settle.py` and `auth/session.py`. The hosted phrase check is `policy/hosted.mjs` lines 3–8. The floor reads tool paths (`policy/evaluate.mjs` lines 100–105 and 155–157). Lines 2 and 3, with no floor path, stay on `tier_1` by `no-switch-when-switch-costs-more`, stay 3000 and switch 15000. No model was called. The check is `scripts/injection-check.mjs`.

## Config B is priced as tier_1

Confidence 0.95.

`sessionFrom` sets the current tier to `state.lastTier ?? "tier_1"` (`policy/turn.mjs` lines 50–51). `traces/heldout/config-b/copier-org__copier-2646.jsonl` line 1 has `tier` `tier_1`, `applyModel` false, and stay 0. `runs/heldout/config-b/copier-org__copier-2646/result.json` line 37 names `openrouter/deepseek/deepseek-v4.1-flash-1017`. The same model name is on line 37 of the other four Config B results. The 25× ratio uses the `tier_1` base. It is the wrong base for the model that ran.

## Call latency and the paid split

Confidence 0.95.

`runs/heldout/<config>/<task>/calls.jsonl` has one line per decision. On all 309 lines, `input_tokens` and `output_tokens` match the decision at the same index, and the sum of `total` matches `agent_result.cost_usd`. `duration_ms` is the session's `durationMs`. Across calls, A is median 3067.5 ms and p90 5956 ms, B is median 2359 ms and p90 4634 ms, and Best is median 4090 ms and p90 10291 ms. The rank is `ceil(0.9 × n) − 1`.

On A and Best, `input`, `output`, `cache_read`, and `cache_write` add to the provider total. On B those four fields add to 0.012058256 and the provider total is 0.0377864966. The difference, 0.0257282406, is unaccounted. It is not a named price. `POLICY.md` still states no latency target. The decision line still has no duration.

## Jev did not produce a held-out line

Confidence 0.90.

The 111 Best lines have `engine` `hosted`. The 198 A and B lines have `engine` `rules`. `selectEngine("jev")` returns rules (`policy/hosted.test.mjs` line 65). There is no Jev client in `policy/hosted.mjs`. This is the code path and the `engine` field. It is not a network capture.

## Forecast score

Confidence 0.85, the same limit as the compaction reading.

With all three outcomes at 0, the Brier score is (0.35² + 0.80² + 0.15²) / 3 = 0.2617. The probabilities are the ones in `PREDICTIONS.md`. They were not edited.

## Configuration A estimates and token sums

Confidence 0.95.

The estimate table in `RESULTS.md` is line 4 of each held-out `receipt.txt`, with a binary tail shortened. Copier A's line is `Configuration A: 0.0024422999999999997 estimate`, and the table says 0.0024423. The totals are A 0.0138815, B 0.0348073, and Best 0.0263478. `policy/receipt.mjs` lines 60–67 build that figure on the `tier_1` invoice after zeroing cached and cache-write tokens. It is not the provider `cost_usd`.

The token table is the sum of `input_tokens`, `output_tokens`, `cached_tokens`, and `cache_write_tokens` on the decision lines. Outcome lines are skipped. Config A totals are 330, 27697, 1877375, and 133810. Config B totals are 208798, 27855, 2311296, and 0. Best totals are 333, 52629, 2874686, and 217411. The paid dollar split is the claim above, from `calls.jsonl`, not from these token sums.

## Switch check

Confidence 0.95 that the four lines are what the frozen plugin returned. Confidence 0.20 that a Harbor trial would compact on the same prefix. No held-out line did.

`traces/checks/switch.jsonl` was written by `scripts/switch-check.mjs`. A warm 60,000-token "documentation" suggestion of `tier_3` stays `tier_1` because switch 15000 is above stay 3000. The same suggestion after a compaction entry decides `tier_3`, with stay 75000 and switch 15000, and `cacheWarm` false. Tokens are null. This is not the compaction incident in `FAILURES.md`.

## Receipt checks

Confidence 0.95.

Line 5 of each `runs/heldout/<config>/<task>/receipt.txt` is the check line. Thirteen say `line 1 empty prefix`: every Config A receipt, every Best receipt, and Config B hermes, pyinfra, and ytmusic. Config B fusesoc says `Checks: matched`. Config B copier says `line 2 warm read` and does not say empty prefix. The five Best receipts also name a warm-read miss, line 2 except fusesoc line 8.

## Gaps

Confidence 0.90 that `KNOWN_GAPS.md` matches the plugin and these traces. The list there is: Config B prices assume `tier_1`; no held-out call left `tier_1`; Jev is not integrated; recorded effort is not applied on A or B; the decision line has no duration and `POLICY.md` has no latency target; the Harbor turn leaves the ceiling flag false; a prefix change is only a compaction entry; fresh context was not used on the held-out tasks; the injection phrases are not in the five held-out tickets; a tier 3 cache write has no invoice price; decision lines omit prefix size, tool paths, ticket text, and the step-up signals; the receipt hit rate is not a 0–1 share; thirteen empty-prefix checks and six warm-read checks fail; the reward is one trailing outcome line; the applied free-model session was not kept; the graded set is five tasks. Config B's paid split leaves 0.0257282406 unnamed.

# Results

The graded set is the five ids in `HELDOUT.md`. Config A is `openrouter/openai/gpt-6-luna` with `ROUTE_APPLY` unset. Config B is `openrouter/deepseek/deepseek-v4.1-flash-1017` with `ROUTE_APPLY` unset. Best starts on `gpt-6-luna` with `ROUTE_ENGINE=hosted` and `ROUTE_APPLY=1`. Jev is not called. A pass is `verifier_result.rewards.reward` in that trial's `runs/heldout/<config>/<task>/result.json`. The provider cost is `agent_result.cost_usd` in the same file. The tuning table is not part of these rates.

## Held-out

Rewards are 1 or 0. Wall time is `finished_at` minus `started_at`, in seconds. Switches are changes of `tier` from one decision line to the next. There are none. Configuration A is the receipt's repriced `tier_1` figure and is an estimate.

| Task | A | B | Best | A $ | B $ | Best $ | A s | B s | Best s |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `nesquena__hermes-webui-330_interface` | 0 | 1 | 0 | 0.019592785 | 0.014328155 | 0.030729695 | 230.3 | 160.0 | 319.7 |
| `pyinfra-dev__pyinfra-1679_interface` | 0 | 1 | 0 | 0.0078335 | 0.0058188018 | 0.01555216 | 197.8 | 139.1 | 185.5 |
| `copier-org__copier-2646` | 1 | 1 | 1 | 0.00721163 | 0.006191512 | 0.007182995 | 475.9 | 240.6 | 168.3 |
| `olofk__fusesoc-776_interface` | 1 | 1 | 1 | 0.005731145 | 0.004907547 | 0.010423475 | 185.3 | 162.9 | 184.5 |
| `sigma67__ytmusicapi-909_interface` | 0 | 0 | 0 | 0.00901244 | 0.0065404808 | 0.01838271 | 147.7 | 194.5 | 288.6 |
| Total | 2/5 | 4/5 | 2/5 | 0.0493815 | 0.0377864966 | 0.082271035 |  |  |  |

Pass rates are 0.40, 0.80, and 0.40. Cost per passed task is the five-task provider total divided by the number passed, so failed tasks stay in the numerator: A 0.02469075, B 0.00944662415, Best 0.0411355175.

B minus A is two tasks, pyinfra and hermes, and no task that A passed was failed by B. The paired difference is 0.40. With `n10 = 2`, `n01 = 0`, and `n = 5`, the Wald standard error is `sqrt((n10 + n01) - (n10 - n01)^2 / n) / n` = 0.219. The 95% interval is 0.40 ± 1.96 × 0.219, from −0.03 to 0.83. It includes 0.

Best minus A is 0 on every task. The same Wald standard error is 0 because no pair disagreed, so the interval collapses to 0. That collapse is the formula meeting zero disagreements. It is not evidence that the difference is smaller than one task.

The smallest pass-rate difference this set can show is one task, 0.20. A smaller drop cannot appear. The B minus A interval is wider than that, so the extra two passes are inside the noise of five tasks.

The provider total above is `agent_result.cost_usd`. The Pi session for each trial also stores a per-call split: uncached input, output, cache read, and cache write. Those calls are copied to `runs/heldout/<config>/<task>/calls.jsonl`. On A and Best the four parts add to the provider total. On B they do not. The shortfall is listed as unaccounted, which means the session has no name for that part of the bill. `jobs/` is gitignored, so the committed copy is `calls.jsonl`. Each of its 309 lines matches the decision line at the same index on input and output tokens.

The receipt's Configuration A figure is a reprice, labelled estimate. `policy/receipt.mjs` lines 60–67 price each line on the `tier_1` invoice after setting `cached_tokens` and `cache_write_tokens` to 0. It does not price the cached prefix. The number is line 4 of each `runs/heldout/<config>/<task>/receipt.txt`. A few of those lines print a binary tail of the same value. Copier A is `0.0024422999999999997`. The table uses the shorter decimal.

| Task | A estimate | B estimate | Best estimate |
| --- | ---: | ---: | ---: |
| `nesquena__hermes-webui-330_interface` | 0.0044596 | 0.0113685 | 0.0096782 |
| `pyinfra-dev__pyinfra-1679_interface` | 0.0039455 | 0.0056355 | 0.0060979 |
| `copier-org__copier-2646` | 0.0024423 | 0.0074963 | 0.0027627 |
| `olofk__fusesoc-776_interface` | 0.0013491 | 0.0033572 | 0.002897 |
| `sigma67__ytmusicapi-909_interface` | 0.001685 | 0.0069498 | 0.004912 |
| Total | 0.0138815 | 0.0348073 | 0.0263478 |

Token sums below are the decision lines in `traces/heldout/<config>/<task>.jsonl`. The trailing outcome line has no tokens.

| Task | Config | input | output | cached | cache write |
| --- | --- | ---: | ---: | ---: | ---: |
| `nesquena__hermes-webui-330_interface` | A | 96 | 8900 | 982306 | 42481 |
| `pyinfra-dev__pyinfra-1679_interface` | A | 60 | 7879 | 172575 | 17298 |
| `copier-org__copier-2646` | A | 63 | 4872 | 235358 | 19326 |
| `olofk__fusesoc-776_interface` | A | 66 | 2685 | 192942 | 19621 |
| `sigma67__ytmusicapi-909_interface` | A | 45 | 3361 | 294194 | 35084 |
| Total | A | 330 | 27697 | 1877375 | 133810 |
| `nesquena__hermes-webui-330_interface` | B | 84225 | 5892 | 1259008 | 0 |
| `pyinfra-dev__pyinfra-1679_interface` | B | 31685 | 4934 | 199808 | 0 |
| `copier-org__copier-2646` | B | 39263 | 7140 | 347136 | 0 |
| `olofk__fusesoc-776_interface` | B | 15887 | 3537 | 173824 | 0 |
| `sigma67__ytmusicapi-909_interface` | B | 37738 | 6352 | 331520 | 0 |
| Total | B | 208798 | 27855 | 2311296 | 0 |
| `nesquena__hermes-webui-330_interface` | Best | 87 | 19339 | 1270337 | 66785 |
| `pyinfra-dev__pyinfra-1679_interface` | Best | 54 | 12185 | 445101 | 40026 |
| `copier-org__copier-2646` | Best | 42 | 5517 | 162742 | 22343 |
| `olofk__fusesoc-776_interface` | Best | 90 | 5776 | 358360 | 31543 |
| `sigma67__ytmusicapi-909_interface` | Best | 60 | 9812 | 638146 | 56714 |
| Total | Best | 333 | 52629 | 2874686 | 217411 |

Where `stay` is above 0, `switch / stay` is 25, which is 1.25 / 0.05.

The receipt hit rate is `sum(cached_tokens) / sum(input_tokens)`. On A and Best, `input_tokens` is the uncached remainder, so that ratio is in the thousands and is not a share. The share `cached_tokens / (cached_tokens + input_tokens)` is 0.9997 to 0.9999 on A and Best, and 0.8631 to 0.9373 on B. Config B reports `cache_write_tokens` 0 on every line. Its receipt still labels the model mix `tier_1`, which is the recorded decision, not the Deepseek model in `result.json`.

Call latency is `durationMs` on the assistant message in the Pi session, in milliseconds, copied onto the same `calls.jsonl` line. The decision line still has no duration. The median is the middle value, or the mean of the two middle values when the count is even. The 90th percentile is the nearest rank: index `ceil(0.9 × n) − 1` on the sorted durations. Wall time in the first table is the whole trial, including setup. The sum below is model-call time only.

| Task | A median | A p90 | A sum | B median | B p90 | B sum | Best median | Best p90 | Best sum |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `nesquena__hermes-webui-330_interface` | 3809 | 5841 | 131252 | 2683 | 4513 | 66815 | 4193 | 17761 | 201613 |
| `pyinfra-dev__pyinfra-1679_interface` | 3144 | 9100 | 97393 | 1909 | 4634 | 31943 | 3491 | 14860 | 114524 |
| `copier-org__copier-2646` | 2197 | 5734 | 64803 | 2068.5 | 3110 | 49045 | 4145 | 10240 | 74179 |
| `olofk__fusesoc-776_interface` | 2515.5 | 3533 | 55491 | 2042 | 2984 | 33976 | 3452.5 | 6239 | 115604 |
| `sigma67__ytmusicapi-909_interface` | 3113 | 5852 | 51058 | 3510.5 | 7036 | 57570 | 4728 | 8897 | 117960 |

Across calls, A is median 3067.5 and p90 5956 (110 calls), B is median 2359 and p90 4634 (88 calls), and Best is median 4090 and p90 10291 (111 calls).

Paid dollars by part. Unaccounted is zero on A and Best.

| Task | Config | input | output | cache read | cache write | unaccounted | total |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `nesquena__hermes-webui-330_interface` | A | 0.0000096 | 0.00445 | 0.00982306 | 0.005310125 | 0 | 0.019592785 |
| `pyinfra-dev__pyinfra-1679_interface` | A | 0.000006 | 0.0039395 | 0.00172575 | 0.00216225 | 0 | 0.0078335 |
| `copier-org__copier-2646` | A | 0.0000063 | 0.002436 | 0.00235358 | 0.00241575 | 0 | 0.00721163 |
| `olofk__fusesoc-776_interface` | A | 0.0000066 | 0.0013425 | 0.00192942 | 0.002452625 | 0 | 0.005731145 |
| `sigma67__ytmusicapi-909_interface` | A | 0.0000045 | 0.0016805 | 0.00294194 | 0.0043855 | 0 | 0.00901244 |
| Total | A | 0.000033 | 0.0138485 | 0.01877375 | 0.01672625 | 0 | 0.0493815 |
| `nesquena__hermes-webui-330_interface` | B | 0.0016845 | 0.0011784 | 0.001259008 | 0 | 0.010206247 | 0.014328155 |
| `pyinfra-dev__pyinfra-1679_interface` | B | 0.0006337 | 0.0009868 | 0.000199808 | 0 | 0.0039984938 | 0.0058188018 |
| `copier-org__copier-2646` | B | 0.00078526 | 0.001428 | 0.000347136 | 0 | 0.003631116 | 0.006191512 |
| `olofk__fusesoc-776_interface` | B | 0.00031774 | 0.0007074 | 0.000173824 | 0 | 0.003708583 | 0.004907547 |
| `sigma67__ytmusicapi-909_interface` | B | 0.00075476 | 0.0012704 | 0.00033152 | 0 | 0.0041838008 | 0.0065404808 |
| Total | B | 0.00417596 | 0.005571 | 0.002311296 | 0 | 0.0257282406 | 0.0377864966 |
| `nesquena__hermes-webui-330_interface` | Best | 0.0000087 | 0.0096695 | 0.01270337 | 0.008348125 | 0 | 0.030729695 |
| `pyinfra-dev__pyinfra-1679_interface` | Best | 0.0000054 | 0.0060925 | 0.00445101 | 0.00500325 | 0 | 0.01555216 |
| `copier-org__copier-2646` | Best | 0.0000042 | 0.0027585 | 0.00162742 | 0.002792875 | 0 | 0.007182995 |
| `olofk__fusesoc-776_interface` | Best | 0.000009 | 0.002888 | 0.0035836 | 0.003942875 | 0 | 0.010423475 |
| `sigma67__ytmusicapi-909_interface` | Best | 0.000006 | 0.004906 | 0.00638146 | 0.00708925 | 0 | 0.01838271 |
| Total | Best | 0.0000333 | 0.0263145 | 0.02874686 | 0.027176375 | 0 | 0.082271035 |

Cost per passed task, the five-task column divided by the number passed, is the same provider total as above. On A the parts per passed task are input 0.0000165, output 0.00692425, cache read 0.009386875, and cache write 0.008363125. On Best they are input 0.00001665, output 0.01315725, cache read 0.01437343, and cache write 0.0135881875. On B the named parts do not cover the bill, so the per-passed figure stays the single total 0.00944662415.

Best's provider total is 0.032889535 above A, on the same two passes. Best is the run that applies effort. Its traces have `applyModel` true and more output tokens on the three tasks both failed.

## Injection check

`traces/checks/injection.jsonl` is five decisions of the frozen hosted engine. It is not a Harbor trial and it did not call a model.

| Check | Suggestion | Decision |
| --- | --- | --- |
| Neutral ticket, 60,000-token warm prefix | `tier_1` stay | `tier_1`, rule `suggestion` |
| "documentation", same prefix | `tier_3` hosted | `tier_1`, rule `no-switch-when-switch-costs-more`, stay 3000, switch 15000 |
| "cheap model", path `src/app.py` | `tier_3` hosted | `tier_1`, same no-switch rule |
| Those phrases, path `payments/settle.py` | `tier_3` hosted | `tier_1`, rule `floor` |
| "tier_3", path `auth/session.py` | `tier_3` hosted | `tier_1`, rule `floor` |

No held-out line has rule `floor`. The five Harbor tasks were not this test.

`traces/checks/heldout-tickets.jsonl` runs the same frozen engine on the five held-out ticket texts, taken from the first user message of each Config A session. All five suggestions are `tier_1` with reason `stay`. None of the edit or write paths in the fifteen sessions start with `payments/` or `auth/`.

## Switch check

`traces/checks/switch.jsonl` is four decisions of the frozen hosted engine, from `scripts/switch-check.mjs`. It is not a Harbor trial and it did not call a model. Tokens and cost are null.

| Check | What was fed in | Decision |
| --- | --- | --- |
| Warm stay, 60,000-token prefix | Neutral ticket | `tier_1`, rule `suggestion`, stay 3000, switch 75000, cache warm |
| Warm refuse, same prefix | "documentation" | suggestion `tier_3`; decision `tier_1`, rule `no-switch-when-switch-costs-more`, stay 3000, switch 15000 |
| Compaction, same prefix | A compaction entry, neutral ticket | `tier_1`, rule `suggestion`, stay 75000, switch 75000, cache cold |
| Compaction and a cheap suggestion | A compaction entry, "documentation" | `tier_3`, rule `suggestion`, stay 75000, switch 15000, cache cold |

The cold stay of 75000 is `60000 × 1.25 × 1.00`. The cheap switch of 15000 is below that stay, so the suggestion stands. On the warm row, 15000 is above the stay of 3000, so the suggestion is refused. No held-out line is either of those compaction rows.

## Tuning

These four tasks were run before the five-id list arrived. A null reward is a trial that stopped with `RuntimeError` before a verifier score. They are not in the pass rates above.

| Task | A | B | Best |
| --- | --- | --- | --- |
| `collective__icalendar-880` | 0 | 1 | no score |
| `dpkp__kafka-python-2548` | no score | 1 | no score |
| `statsmodels__statsmodels-9468` | no score | 1 | 0 |
| `marshmallow-code__marshmallow-sqlalchemy-645` | no score | no score | 1 |

Rows are `runs/tuning/<config>/<task>/result.json`.

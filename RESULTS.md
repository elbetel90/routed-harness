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

Provider cost is one number per trial. The logs do not split that payment into cached input, uncached input, and output dollars. Token sums are in each `traces/heldout/<config>/<task>.jsonl`. Where `stay` is above 0, `switch / stay` is 25, which is 1.25 / 0.05.

The receipt hit rate is `sum(cached_tokens) / sum(input_tokens)`. On A and Best, `input_tokens` is the uncached remainder, so that ratio is in the thousands and is not a share. The share `cached_tokens / (cached_tokens + input_tokens)` is 0.9997 to 0.9999 on A and Best, and 0.8631 to 0.9373 on B. Config B reports `cache_write_tokens` 0 on every line. Its receipt still labels the model mix `tier_1`, which is the recorded decision, not the Deepseek model in `result.json`.

Median latency per LLM call is not in the decision lines. There is no duration field, so it is not reported.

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

## Tuning

These four tasks were run before the five-id list arrived. A null reward is a trial that stopped with `RuntimeError` before a verifier score. They are not in the pass rates above.

| Task | A | B | Best |
| --- | --- | --- | --- |
| `collective__icalendar-880` | 0 | 1 | no score |
| `dpkp__kafka-python-2548` | no score | 1 | no score |
| `statsmodels__statsmodels-9468` | no score | 1 | 0 |
| `marshmallow-code__marshmallow-sqlalchemy-645` | no score | no score | 1 |

Rows are `runs/tuning/<config>/<task>/result.json`.

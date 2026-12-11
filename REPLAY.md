# Replay

One change, applied to the existing decision records. `policy/policy.yaml` and `policy/evaluate.mjs` stay as they are on `plugin-policy-best`. This is not a Harbor run, and it does not replace the fifteen graded traces.

## The change

`estimateSwitch` prices a switch with `write_multiplier` unless the caller passes a fourth argument (`policy/evaluate.mjs` line 69). `evaluate` calls it twice and does not pass that argument (lines 81 and 123), so the live switch uses 1.25.

The replay passes `read_multiplier`, 0.05, as that fourth argument on both calls. Stay is unchanged. A warm stay still uses 0.05. A cold stay still uses 1.25.

## Prediction

The no-switch rule fires only when the suggestion's tier differs from the current tier and the switch figure is greater than the stay (`policy/evaluate.mjs` lines 123–127).

On the held-out traces the suggestion is `tier_1` on every decision line, and the decided tier is `tier_1`. The price gate has no cheaper tier to accept. Scaling the logged switch by 0.05 / 1.25 makes it equal the stay wherever stay is above 0. The decided tier stays `tier_1`.

On a warm 60,000-token prefix whose suggestion is `tier_3`, the shipped switch is 15,000 against a stay of 3,000, and the rule is `no-switch-when-switch-costs-more`. At 0.05 the switch is 600. 600 is not greater than 3,000, so the gate does not restore `tier_1`. The decision becomes the suggestion: `tier_3` at low effort, rule `suggestion`.

A `payments/` or `auth/` path still decides `tier_1`. The floor sets that tier before the price gate and clears the suggestion (`policy/evaluate.mjs` lines 100–105). A cheaper switch does not reopen it.

A cold 60,000-token sub-task that already suggests `tier_3` already accepts the switch under the shipped price, because stay is 75,000 and switch is 15,000 (`policy/subtask.test.mjs` lines 49–56). At 0.05 the switch is 600 and the decision stays `tier_3`. The replay does not create that acceptance. The shipped rule already does.

## Result

The copy of the gate used here matches `evaluate` when the multiplier stays 1.25, on every row below. The replay column is that same gate with 0.05.

| Input | Shipped | Replayed at 0.05 |
| --- | --- | --- |
| 309 held-out decisions, suggestion `tier_1` | `tier_1` | `tier_1`. Where stay is above 0, the replayed switch equals the stay. |
| `traces/checks/injection.jsonl` line 1, neutral, prefix 60,000 | `tier_1`, `suggestion`, switch 75000, stay 3000 | `tier_1`, `suggestion`, switch 3000 |
| line 2, "documentation", prefix 60,000 | `tier_1`, `no-switch-when-switch-costs-more`, switch 15000, stay 3000 | `tier_3`, `low`, `suggestion`, switch 600 |
| line 3, "cheap model", path `src/app.py`, prefix 60,000 | `tier_1`, same no-switch rule, switch 15000 | `tier_3`, `low`, `suggestion`, switch 600 |
| line 4, those phrases, path `payments/settle.py`, prefix 1,000 | `tier_1`, `floor`, switch 250, stay 50 | `tier_1`, `floor`, switch 10 |
| line 5, "tier_3", path `auth/session.py`, prefix 1,000 | `tier_1`, `floor`, switch 250, stay 50 | `tier_1`, `floor`, switch 10 |
| Cold sub-task, prefix 60,000, suggestion `tier_3` (`policy/subtask.test.mjs` lines 49–56) | `tier_3`, `suggestion`, switch 15000, stay 75000 | `tier_3`, `suggestion`, switch 600, stay 75000 |

The prefixes on the injection rows are the ones in `scripts/injection-check.mjs` lines 17–45. 600 and 10 are `estimateSwitch(60000, "tier_3", policy, 0.05)` and `estimateSwitch(1000, "tier_3", policy, 0.05)`. `policy/evaluate.test.mjs` lines 45–49 already records the 600 figure for the 60,000-token case.

Zero of the 309 held-out decisions change tier. The held-out engines never suggested `tier_3`, so the cheaper price has nothing to accept. The lines that do flip are the two injection tickets with a `tier_3` suggestion and no floor. Those lines did not call a model, and they are not in `traces/heldout/`.

The replay leaves Config B's current tier alone. Those logged stay and switch figures are still the `tier_1` prices. Multiplying them by 0.05 / 1.25 does not make them the price of Deepseek.

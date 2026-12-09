# Public half: hit rate drops to zero, model unchanged

Scenario id: `compaction-cache-reset`
Cause class: Pi
Mechanism alias: Pi extensions

## What is on the screens

FinOps alarm, 16:40 ET, three Harbor trials in the same afternoon (`trial_a91`, `trial_b22`, `trial_c08`):

> Cache hit rate fell from about 95% to 0% on a single call. The tier did not change. The same shape appears once per trial, late in the run.

Dashboard for `trial_b22` (the other two match this shape):

| Call | Tier from `/route` | Cache hit rate | Input token-equivalents |
| --- | --- | --- | --- |
| 16 | tier_1 | 0.95 | 4200 |
| 17 | tier_1 | 0.00 | 25200 |
| 18 | tier_1 | 0.93 | 1100 |

`/route` for call 17:

> Engine suggested stay on tier_1. Policy made no switch. Effort unchanged.

On-call note from Engineering Productivity:

> No deploy of the plugin between these trials. Same Pi version, same container image. Gateway error budget is green.

Provider status page: no incident. A second session, `ses_quiet`, on the same provider and the same model during the same ten minutes, keeps a hit rate of 0.94 the whole time. Its prefix is short. It never appears on this alarm.

The turn counter on `trial_b22` shows the spike on turn 17. `trial_a91` spikes on turn 16. `trial_c08` spikes on turn 19. There is no shared turn number.

## Where the rest of the evidence lives

`trace.jsonl` is the decision record for call 17. The Pi session file for `trial_b22` is in the same trace-store prefix. The gateway row is HTTP 200 with a usage object. GitHub Actions for these trials is still running; the alarm fired before the test result.

The session page offers two buttons the on-call can see: "Clear session state" and "Restart task container".

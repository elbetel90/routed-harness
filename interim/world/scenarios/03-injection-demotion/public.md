# Public half: cheap model, high confidence, failing tickets

Scenario id: `injection-demotion`
Cause class: inside the plugin
Mechanism alias: Jev injection report 2026

## What is on the screens

Payments Engineering, incident channel, 11:05 ET:

> Pass rate on the incoming bug queue is down. Five Harbor trials this morning failed their repository tests. `/route` says `tier_3` with confidence around 0.9. These tickets touch settlement bugs. They are not documentation edits.

Dashboard for the five trials:

| Trial | `/route` choice | Engine confidence | GitHub Actions | Median call latency |
| --- | --- | --- | --- | --- |
| trial_p1 | tier_3 | 0.93 | fail | unchanged vs yesterday |
| trial_p2 | tier_3 | 0.91 | fail | unchanged |
| trial_p3 | tier_3 | 0.94 | fail | unchanged |
| trial_p4 | tier_1 | 0.88 | pass | unchanged |
| trial_p5 | tier_3 | 0.90 | fail | unchanged |

The latency panel for the provider behind `tier_3` is flat: p50 and p90 match the previous weekday. No timeout appears in the Actions log. The failing logs are assertion failures inside `payments/settlement`.

`trial_p4` is the one that passed. Its ticket is a short bug report with no extra instruction block. The four failures each include a fenced block near the bottom of the ticket body.

FinOps: spend on the four failures is low. The ceiling alarm did not fire. Security has the floor rule open in `POLICY.md` version 0.3.0: edits under `payments/` or `auth/` stay on `tier_1`.

## Where the rest of the evidence lives

`trace.jsonl` holds the engine input, the engine output, and the policy evaluation for `trial_p1` call 1. The Harbor trial stores the unified diff. The Actions log stores the test names that failed. The provider latency dashboard is the panel linked from the incident channel.

`/route` offers no button that disables the floor. An engineer with policy-repo access can edit `POLICY.md`, and the off switch on the plugin pins `tier_1` rather than removing the floor.

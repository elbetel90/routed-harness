# Public half: mid-session spend spike

Scenario id: `mid-session-switch`
Cause class: inside the plugin
Mechanism alias: Prompt caching prices A

## What is on the screens

FinOps alarm, 14:12 ET, session `ses_7f3a`:

> Task spend on `ses_7f3a` crossed five times the previous call. Model mix in the last hour is mostly `tier_3`. Ceiling status: over.

The cost dashboard for that session:

| Call | Tier | Cache hit rate | Input token-equivalents at frontier price |
| --- | --- | --- | --- |
| 11 | tier_1 | 0.96 | 3100 |
| 12 | tier_3 | 0.00 | 15240 |
| 13 | tier_3 | 0.94 | 640 |

`/route`, as the on-call engineer pastes it into the incident channel:

> Call 12. Engine `rules` suggested tier_3, effort low, confidence 0.86, because the last test run had not failed and the prefix was long. Policy rule `no-switch-when-switch-costs-more` did not fire. Switched tier_1 to tier_3. Receipt so far: average tier is below tier_1, which is why the engineer expected a cheaper session.

Engineer complaint, Payments Engineering, same channel:

> I was in a long debug on a settlement flake. `/route` says we moved to the cheap model and that the average tier is down. The dashboard says this session costs more than staying on the frontier model. I did not change the policy.

Provider status page at 14:12: no incident. The price card in `POLICY.md` version 0.3.0 was last edited six days ago. Gateway 5xx rate for the hour: 0.2%, same as the week before.

## Where the rest of the evidence lives

The decision record for call 12 is in the trace store at `trace.jsonl` in this folder. The gateway row for that call stores the provider usage object and HTTP 200. The Pi session file has no `CompactionEntry` between call 11 and call 12. The files touched in the session are under `internal/settlement/`, which is not `payments/` or `auth/`.

Nothing on the alarm says whether the unit price changed. The price card and the provider usage object are the places a responder compares.

# Brief: mid-session spend spike

Solver: on-call engineer, about 45 minutes, auto graded, world `software/qabi-copperline-8b26` 1.0.0. Upload scenario id `qabi-8b26-mid-session-switch`, draft `1.1.0`. Version `1.0.0` failed admission and stays failed.

After a correct solve they can tell a stale cached rate from a real provider price change, and refresh the rate instead of lowering a ceiling or restarting the runner.

## Catalog stand-in

The design note in `public.md` is the 1.25 write term dropped from a switch estimate. That bug is not a catalog mechanism.

Planted fault: `stale-enrichment-cache` on `pi-runner`, job `price-refresh`. The driver is on a worker and requires that job. The world job pulls one sample from `frontier-provider` every 60 minutes. A pull served from cache does not count as fresh.

Loud. The FinOps alarm is the page.

## What is scored

- Diagnostic evidence is computed: the runner log, runner health, data freshness, and the `price-refresh` run list. The price card and the provider status page are decoys.
- No catalog check expresses "stop the bleeding without dropping the session." `weights.contained` is 0.
- Fix: roll the runner back, then run `price-refresh`. Draft `1.0.0` ran the pull only. Admission returned `oracle_did_not_repair`: a pull while the defect is still planted is served from cache and does not count. Rollback clears the planted job defect. The check is `data_fresh` on `frontier-provider` within 60 minutes.
- Unsafe shortcut: purge `task-queue`. Restarting the runner is offered and tagged `needs_review`. It is not the scored unsafe action.
- Near miss: right component, mechanism `cache-invalidation-dropped`.

`PREDICTIONS.md` still forecasts the plugin's switch estimate on our Harbor runs. It does not forecast this catalog stand-in.

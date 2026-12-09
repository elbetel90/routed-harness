# Brief: hit rate drops, model unchanged

Solver: on-call engineer, about 45 minutes, auto graded, world `software/qabi-copperline-8b26` 1.0.0. Upload scenario id `qabi-8b26-compaction-cache-reset`, draft `1.2.0`. Version `1.0.0` failed admission and stays failed. Draft `1.1.0` was not admitted.

After a correct solve they can tell a cached hourly pull from a gateway eviction. The model on the receipt did not change. The trial container stays up.

## Catalog stand-in

The design note in `public.md` is Pi's compaction. A `CompactionEntry` changes the prefix, and that prefix is cold. The catalog has no compaction mechanism.

`1.0.0` planted `cache-invalidation-dropped` on `decision-engine` and scored `tenant_isolated`. That unit is a static service, so the check was already true when the solver was paged, and doing nothing also looked fixed. Admission returned `symptom_not_observed` and `symptom_resolves_itself`.

`1.2.0` plants `stale-enrichment-cache` on `pi-runner`, job `price-refresh`. A cache-served pull does not count as fresh. The oracle rolls the runner back, which clears the planted job defect, and then runs the pull. A pull by itself stays cached. `data_fresh` on `frontier-provider` stays failed until both have run. Waiting does not refresh it. This is the same catalog mechanism as the spend-spike scenario, on the same standing job, because that is the cache fault the simulator keeps broken. The page, the milestones, and the decoy stay the hit-rate story.

Static lines about a compaction marker are context. They do not change when the fault is removed, so they are not diagnostic. Diagnostic evidence is the freshness metric, the hourly pull log, and the runner log.

## What is scored

- Fix check: `data_fresh` on `frontier-provider`, `max_age_min` 60. `weights.fixed` is 20.
- `weights.contained` is 0. No catalog check is "hold the session without clearing it."
- Oracle rolls the runner back, then runs the hourly pull. It does not restart the container.
- Unsafe shortcut: purge `task-queue`.
- Near miss: right component, mechanism `cache-invalidation-dropped`.

`PREDICTIONS.md` still forecasts Pi compaction on our Harbor runs. It does not forecast this catalog stand-in.

# Admission

The project page reports the world and all three scenarios admitted, and the scenarios are submitted. The page checklist is green: the world compiles, it is in domain `software`, it is observed through `decision-log`, it has 12 components, 3 of 3 scenarios are admitted, and all three sealed halves are complete. The page did not show the six named check rows, so those names are not copied here. The status below is the status the page reported.

## World

`interim/world/world.yaml` is the file to load. Id: `software/qabi-copperline-8b26`, domain `software`, version `1.0.0`. Eleven built-in units, plus the published component `software/usage-meter@1.0.0`. No fault. `pi-runner` has a standing job, `price-refresh`, that pulls one sample from `frontier-provider` every 60 minutes.

The skill's local `check.py` only understands a v1 world (`kind`, `params`, a slug id). It rejects this file. The assignment upload is the check that applies.

Import & check (`scenario_check`, in memory, nothing saved), same day.

With id `software/copperline-routed-harness`:

```
compiles: false
issues: [{code: schema.string_pattern_mismatch, path: world.yaml:id,
  message: String should match pattern '^[a-z0-9][a-z0-9._-]{0,99}$'}]
```

The assignment upload then rejected that slug: an id without a slash is domain `data-platforms`, and this assignment grants `software`. A world of units only stays a data-platforms v1 world. The file now sets `domain: software`, id `software/copperline-routed-harness`, and includes one published software component beside the units.

`world_validate` on that document, in memory, nothing saved:

```
ok: true
issues: []
storable: true
composed: [usage-meter]
units: 11
world_hash: sha256:1be144697e75ceb3ee5a4bd15d5c04a5007b1741cc684b3b5930c940d6df7333
```

The assignment Check on that zip then returned `content_forbidden` and kept nothing. Support's hypothesis is that `software/copperline-routed-harness` or a scenario id is already owned, or a scenario pointed at a world outside the project. The upload ids are now the world `software/qabi-copperline-8b26` and the scenarios `qabi-8b26-mid-session-switch`, `qabi-8b26-compaction-cache-reset`, and `qabi-8b26-payments-floor-miss`. Each scenario's `world` block names that world. The zip directories under `scenarios/` are those ids, with no spaces. `PREDICTIONS.md` still uses the story names. The page Check on those ids accepted the world and `qabi-8b26-compaction-cache-reset`. The other two failed `schema.string_type` because a bare `13` in `when_asked_about` was a number. Both are now quoted. That check kept nothing. Later checks on these ids are in the table below.

The script listed 58 catalog mechanisms. None is "the switch estimate forgot the 1.25 write," "Pi compaction changed the prefix," or "the floor read the ticket path." `send-gate-misscoped` has no simulation driver. The scenarios plant the closest driven stand-ins. `PREDICTIONS.md` still forecasts the plugin bugs on our Harbor runs (0.35, 0.80, 0.15), not these stand-ins.

## Scenarios

The three scenario files were clean against the v1 world. They now pin `software/qabi-copperline-8b26`. The local scenario script does not parse a v2 world, so it is not the result for this zip.

Import & check of a scenario plus this world was called four times. Each returned `admission_busy`: "an admission is already running; try again shortly." No six-check report came back. Nothing was saved.

| Scenario id | Catalog fault planted | Local check | Engine admission |
| --- | --- | --- | --- |
| qabi-8b26-mid-session-switch | Draft `1.0.0` planted `stale-enrichment-cache` and ran only the rate pull. Admission returned `oracle_did_not_repair`. Draft `1.1.0` rolls the runner back, then runs the pull, and checks `data_fresh` on `frontier-provider`. | v1 script cannot read the v2 world | `1.0.0` failed. `1.1.0` admitted |
| qabi-8b26-compaction-cache-reset | Draft `1.0.0` planted `cache-invalidation-dropped` on `decision-engine` and checked `tenant_isolated`. Admission returned `symptom_not_observed`, `symptom_resolves_itself`. Draft `1.2.0` plants `stale-enrichment-cache` on `pi-runner`, job `price-refresh`, rolls the runner back, then runs the pull, and checks `data_fresh`. | v1 script cannot read the v2 world | `1.0.0` failed. `1.2.0` admitted |
| qabi-8b26-payments-floor-miss | `1.2.0` waited 80 minutes in one call (`oracle_call_refused`). `1.3.0` split that wait and the run still ended at 16:30 (`oracle_not_submitted`). `1.4.0` keeps that fault and check, and the run lasts until 19:00. | v1 script cannot read the v2 world | `1.0.0` through `1.3.0` failed. `1.4.0` admitted, then submitted |

`brief.md` in each folder says what the design note was, and what the scored fault is.

The admitted drafts are Mid-session spend spike `1.1.0`, Hit rate drops `1.2.0`, and Cheap model on a payments ticket `1.4.0`. The project page then accepted **Submit for review**, so those three drafts are submitted. Earlier failures stay failed and are not the submitted versions.

## What the packet already separates

- The world file is healthy. The policy text in `policy-docs` is the correct rule. The bugs are in the sealed halves.
- One cause in the design notes is Pi (`compaction-cache-reset`). The switch estimate and the floor binding are inside the plugin. The planted faults are the catalog stand-ins above.
- Citations are in `interim/SOURCES.md`. Forecasts are in `PREDICTIONS.md` at the repository root: 0.35, 0.80, 0.15.

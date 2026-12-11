# Design

Two engines share one function, `suggest(session, policy)`. It returns a tier, an effort, a confidence, and a reason. `policy/rules.mjs` uses no model. It steps up when a command failed or the same path was edited twice, steps down on a cold cache after two passing commands, and otherwise stays. `policy/hosted.mjs` is the second engine. `ROUTE_ENGINE=hosted` selects it. Any other value, including unset, selects rules. Swapping engines does not edit `policy/policy.yaml`.

`evaluate` in `policy/evaluate.mjs` runs after the suggestion and can replace it. The order is off, allow-list, floor, step-up or step-down, no-switch, ceiling, then the floor again. A floor forces `tier_1` and at least default effort when a tool path is under `payments/` or `auth/`. Ticket text is not read by `evaluate`. The hosted engine does read the user prompt, and only as advice.

## Two levels

A call inside the session is decided on `turn_start`, before the provider request. That decision sees the prefix size, the tool paths recorded so far, whether a command failed, whether the same path was edited twice, whether the last two commands passed, idle time, whether a compaction entry is in the session, and the saved user prompt. The plugin does not rewrite Pi's request.

A sub-task is a second `pi` process started by `/subtask`, with `--no-tools` and the written spec as its only user message. The parent transcript and the parent's tool paths are not copied. `ROUTE_SUBTASK=1` marks the child's first call `freshContext`, so the cache is cold. After that call, `lastTier` is set and a later call in the same child can be warm.

## What a switch costs

Stay and switch are planning-card estimates, not the invoice. Bases are 1.00, 0.40, and 0.20. A warm stay is `prefix × 0.05 × current base`. A switch, and any cold stay, is `prefix × 1.25 × destination base`. On a warm 60,000-token `tier_1` prefix, staying is 3,000 and a switch to `tier_3` is 15,000, so no-switch keeps `tier_1` when the suggestion was the only reason to move. The same prefix in a fresh sub-task has a cold stay of 75,000, and the switch at 15,000 stands.

The cache is warm only when the call is not a fresh sub-task, the session has no compaction entry, the previous call used this tier, and the idle gap is at most 30 minutes. The live session starts with the prefix marked unchanged and clears that mark when a compaction entry is present. A switch to another provider cannot read the old cache, so the estimate prices a cache write. Changing effort on the same tier is not a switch. The no-switch rule does not block a step-up, a step-down, or a floor.

`evaluate` can step a tier down when `wouldCrossCeiling` is set, the cache is cold, and no floor applies. The live turn always passes that flag as false, so a Harbor session does not step down for the ceiling. The ceiling comparison is covered by `policy/evaluate.test.mjs`.

## Compaction and the mid-run model change

A session entry of type `compaction` makes the next decision cold. The model is not changed by the compaction itself. The next call pays a cache write if it stays, and a switch is priced the same way, as a cold destination.

`setModel` runs only when `ROUTE_APPLY=1`, and it runs on `turn_start` before the request. The check was one applied session: it started on the free model, and the next call went to `openai/gpt-6-luna`. With `ROUTE_APPLY` unset, the same hook writes the decision and leaves the model Harbor started.

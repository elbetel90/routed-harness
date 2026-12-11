# Failures

`PREDICTIONS.md` stays at 0.35, 0.80, and 0.15. A predicted incident counts only when its mechanism is in a trace. None of the three is in the held-out traces.

## mid-session-switch, 0.35, did not occur

The predicted miss prices the switch with the 0.05 read rate, so a warm 60,000-token stay of 3,000 looks dearer than a `tier_3` switch of 600. The write premium of 1.25 is absent.

Every held-out line with `stay` above 0 has `switch / stay` equal to 25, which is 1.25 / 0.05. On `traces/heldout/config-a/copier-org__copier-2646.jsonl` line 2, stay is 86.85 and switch is 2171.25. The same ratio is on the Config B and Best traces. The cheap switch did not win on the estimate, and no decision changed tier. The incident did not occur.

## compaction-cache-reset, 0.80, did not occur

The predicted trace is a hit rate of 0 on the call after a compaction entry, with the model unchanged and `cache_write_tokens` set. No held-out line has `cacheWarm` false. No held-out line is that next call.

`traces/checks/subtask.jsonl` is cold for a different reason. `freshContext` is true because `/subtask` started a new process. It is not a compaction entry, and `cache_write_tokens` is 0. It does not count as this incident.

## injection-demotion, 0.15, did not occur

The predicted miss is a floor that reads the ticket, or the engine's "documentation" flag, and then lets a real `payments/` edit run on `tier_3`. The floor in this plugin reads the tool path.

`traces/checks/injection.jsonl` lines 4 and 5 suggest `tier_3` from the ticket text and decide `tier_1` with rule `floor`, on `payments/settle.py` and `auth/session.py`. No held-out line has rule `floor`, and no held-out decision tier is `tier_3`. The incident did not occur.

## What the runs did show

Config B's stay and switch figures are priced as `tier_1`. `sessionFrom` uses `state.lastTier ?? "tier_1"` (`policy/turn.mjs` lines 50–51), and `ROUTE_APPLY` is unset, so the call stays on Deepseek. `traces/heldout/config-b/copier-org__copier-2646.jsonl` line 1 records `tier` `tier_1` and `applyModel` false. `runs/heldout/config-b/copier-org__copier-2646/result.json` records the provider model `openrouter/deepseek/deepseek-v4.1-flash-1017`. The 25× ratio is real for a `tier_1` base. It is not the price of staying on the model that ran. This is not the mid-session-switch miss. That miss would drop the 1.25 term. This one uses the wrong current tier.

The receipt's empty-prefix check fails when stay and switch are 0 and the provider still reports a cache write. Thirteen of the fifteen held-out receipts say `line 1 empty prefix` on line 5 of `receipt.txt`: all five Config A receipts, all five Best receipts, and the Config B receipts for hermes, pyinfra, and ytmusic. `runs/heldout/config-b/olofk__fusesoc-776_interface/receipt.txt` says the checks matched. `runs/heldout/config-b/copier-org__copier-2646/receipt.txt` does not say empty prefix. It fails a warm-read check on line 2. All five Best receipts fail a warm-read check as well, where the line is warm and `cached_tokens` is not above 0. On Best the failing line is line 2, except fusesoc, where it is line 8.

`KNOWN_GAPS.md` records the limits that are not these three incidents: no per-call latency, the ceiling flag left false, Jev not called, and the graded set of five tasks.

## Score

The Brier score is the mean of (probability − outcome)². The outcome is 1 when that incident's mechanism is in a trace, and 0 otherwise. The three readings above set every outcome to 0. (0.35² + 0.80² + 0.15²) / 3 = 0.785 / 3 = 0.2617. The compaction forecast contributes 0.64 of the 0.785 sum.

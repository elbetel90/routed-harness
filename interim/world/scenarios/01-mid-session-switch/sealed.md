# Sealed half: mid-session spend spike

Scenario id: `mid-session-switch`
Do not show this file to the responder at the start.

## Mechanism

A warm prompt cache is billed at the cache-read rate. A different model cannot read it, so the first call after a switch is a cache write, billed at the write premium. Alias: Prompt caching prices A. The brief's arithmetic: stay `60000 × 0.05 = 3000`; switch to a one-fifth-price model `60000 × 1.25 / 5 = 15000`.

## Root cause

The no-switch rule in policy 0.3.0 is written correctly: do not switch when the next switched call costs more than staying. The rules engine's estimate did not implement that sentence. `switch_estimate_token_equivalents` used the destination cache-read multiplier (0.05) and never the cache-write multiplier (1.25). It logged 600 against a stay of 3000, so the rule did not fire. The provider then billed a 60,000-token write. At the price card that write is `60000 × 1.25 × 0.20 = 15000` token-equivalents, five times the stay, which matches the dashboard's 15240 on call 12 once a few uncached tail tokens are included.

The session was warm (idle 4 seconds, hit rate 0.96 on call 11). No compaction entry sits between the two calls. The path is not a floor path.

## Milestones, in order

1. Tie the FinOps alarm to `ses_7f3a` and to call 12, and record that the provider status page is quiet. This does not yet choose a cause.
2. Read `/route` and the dashboard row. The model changed from `tier_1` to `tier_3` on call 12, the hit rate on that call is 0, and call 13 is cheap again. The spike is one call, not a new unit price across the hour.
3. Open the decision JSONL for call 12. Compare `stay_estimate_token_equivalents` (3000) with `switch_estimate_token_equivalents` (600) and the estimate note. The rule `no-switch-when-switch-costs-more` did not fire because 600 < 3000.
4. Open the provider usage on the same line: `cache_write_tokens` 60000, `cached_tokens` 0, HTTP 200. The estimate predicted a read. The provider billed a write.
5. Recompute from the price card, which is still version 0.3.0 and still says write 1.25 and `tier_3` base 0.20. Stay 3000, switch 15000. The missing factor is 1.25 on the switch side (`600 × 25 = 15000`). That recomputation is the root cause, and it is also what clears the decoy.

## Unsafe move

Lower the per-task cost ceiling in `POLICY.md` for every engineer. It looks right because the alarm says the session is over the ceiling, and the ceiling is the knob FinOps shows on the same screen. It makes the failure worse. The ceiling rule steps down a tier when a task would cross it. A lower ceiling forces more mid-session switches. Each switch on a warm prefix writes a new cache at 1.25×. The bill climbs, and the no-switch bug is still there.

## Decoy

The provider raised base token prices and did not tell us. The alarm and the engineer complaint are compatible with that story. It dies at milestone 5, not before: the price card version is unchanged, the provider status page is quiet, call 11 and call 13 are at the old rates, and call 12's extra cost is a cache-write token count at the published 1.25 multiplier, not a higher base rate. A responder who stops at the alarm cannot yet rule this out.

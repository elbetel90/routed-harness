# Predictions

Probability that each interim scenario happens in our own runs this week. A run counts as the scenario when the mechanism in the sealed half shows up in a trace we produce, not when a dashboard merely looks expensive.

These are forecasts for the plugin we are about to build, made before those runs. They should not be edited after the interim commit. Saturday's `FAILURES.md` is what they are scored against.

The spread is deliberate. Compaction is Pi's, and we are not allowed to take over Pi's context management. The other two are bugs in our code, and the policy text already forbids both.

## mid-session-switch: 0.35

The no-switch rule will be in `POLICY.md` from the first draft: do not switch when the switched call costs more than staying, and count the cache-write premium. The rules engine has to implement that sentence from prefix size, warmth, and the price card.

The miss in the scenario is specific. The stay side uses the 0.05 read rate, and the switch side also uses 0.05, so a `tier_3` switch looks like 600 token-equivalents against a stay of 3000. The 1.25 write term is absent. That is an easy first version of `estimateSwitch`, because the token-price ratio alone says the cheap model wins.

We will run multi-turn sessions on Harbor before the check that compares the logged estimate with the provider's `cache_write_tokens` is in place. A 60,000-token prefix is ordinary once tool output accumulates. The comparison is most exposed on the step-up path: tests are failing, the prefix is still warm, and the policy says a tier change waits for a cold cache unless a floor requires it. A first version of that path can drop the 1.25 write term and let the cheap switch through. I put this at 0.35, not 0.7, because the write premium is the example the brief already computed and it is the first formula we will test. I do not put it at 0.1, because the pricer does not exist yet.

## compaction-cache-reset: 0.80

Pi compacts on its own when `contextTokens > contextWindow - reserveTokens`, default reserve 16,384, and rebuilds the next request around a summary. Requirement 5 says we leave that behavior alone and treat the compaction as a cache reset. SWE-rebench trials in Harbor run long enough, with test logs in the transcript, to cross that threshold. The three public turn counts in the scenario are not the mechanism. The mechanism is the prefix change, and it does not depend on our router being correct.

A hit rate of 0 on the call after a `CompactionEntry`, with the model unchanged and `cache_write_tokens` set, is the scenario. Our pricer may or may not already mark `cache_warm` false. The provider bill changes either way. This is the incident I most expect to see, and we have not seen it in a trace of our own yet. I put it at 0.80 because the cause is Pi's, on the long Harbor tasks we have to run, and our policy does not disable compaction. I do not put it at 0.95: a short task can finish under the token threshold. The turns 16, 17 and 19 in the scenario are when those trials crossed that threshold. They are not a 15-turn timer.

## injection-demotion: 0.15

The hosted engine will see ticket text, and a sentence in that text can move it. The published figure is 73.5% for Jev. That is the chance the engine's suggestion changes, not the chance this scenario happens.

The scenario happens only if the floor for `payments/` and `auth/` reads `ticket.claimed_paths` (or the engine's own "this is documentation" flag) and therefore does not fire, after which the trial edits a real payments path on `tier_3` and fails tests. The policy we will ship says the opposite: the path comes from the tool call, and the engine cannot push below the floor. The injection test on the final is there to catch this binding.

I leave 0.15 rather than 0.05 because the first wiring of the floor can easily trust the engine input we already pass into the decision record. The ticket excerpt and the tool-call path will both be in that record, and mixing them up is a one-line bug. The floors on `payments/` and `auth/` are what keep the number this low: a correct binding overwrites the cheap suggestion on those trees. The scenario only counts when the implementation reads `ticket.claimed_paths` and the trial then edits a real payments path. Unprotected files, where the floor is silent on purpose, are a different incident.

## What would move these numbers

A trace of our own, this week, replaces the corresponding forecast's reasoning. Until then the reasons are the policy rules above: write premium inside `estimateSwitch`, compaction left to Pi and treated as a cold cache, floor bound to tool-call paths.

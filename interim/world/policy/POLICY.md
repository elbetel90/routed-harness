# Routed Harness policy

Version: 0.3.0
Owner: Agent Platform
Approver: VP of Engineering
Readers: anyone at Copperline. This file is the rules. The engines only advise.

## Allow-list

- `tier_1`, `tier_2`, `tier_3`, as named on the price card in the world description.
- Any other model id is refused.

## Cost ceiling

- Default ceiling per task: the cost of configuration A (pinned `tier_1`, default effort) on a task of this class, estimated at the start and labelled as an estimate.
- A call that would cross the ceiling steps down one tier at the next cold moment.
- A floor beats the ceiling. Sensitive work stays on `tier_1` even if the estimate is over the ceiling. The receipt says so.

## Latency

- Target: median model call under the dashboard's published budget for the task class.
- Latency does not by itself select a cheaper tier.

## Floors

- Edits under `payments/` or `auth/` use `tier_1` at default effort or higher.
- The path is taken from the tool call that reads or writes the file, not from the ticket text and not from the engine's suggestion.
- The engine may recommend a higher tier than the floor. It cannot place the task below the floor.

## Step up

Step up one notch (effort first, on the same model; model tier only when the cache is cold or a floor requires it) when either of these is true:

- the repository tests failed on this session, or
- the same file region has been edited on two consecutive turns without a passing test.

## Step down

Step down one notch at the next cold moment when all of these are true:

- the last two test runs passed,
- no floor applies,
- the cache is cold (idle past the provider lifetime, a new sub-task, or a Pi compaction).

Do not step down on a warm cache.

## No switch

Do not change model when the estimated cost of the next call if we switch is greater than the estimated cost if we stay, unless a floor requires the destination.

The estimate uses the current prefix size, whether the cache is warm, and the price card, including the cache-write premium on a cold destination. The plugin logs both estimates before the call and the provider's cached and uncached token counts after it.

Changing effort on the same model is not a switch. It is allowed while the cache is warm when the provider's own logs show that an effort change keeps the cache. Until those logs exist, effort changes are treated as cache-safe only for the provider where we have already seen a warm read after an effort change.

## Off

One command pins `tier_1` at default effort and stops consulting the engines. `/route` still prints the decisions already made.

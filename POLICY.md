# Routed Harness policy

The rules below match interim policy 0.3.0. The file the plugin loads is [policy/policy.yaml](policy/policy.yaml). Engines only advise. This file is the permission.

## Allow-list

`tier_1`, `tier_2`, and `tier_3` are the only tiers. Any other name is refused and the current tier is kept.

## Models

| Tier | Role | Model |
| --- | --- | --- |
| `tier_1` | Configuration A. Floor for `payments/` and `auth/` | `openai/gpt-6-luna` |
| `tier_2` | Mid | `qwen/qwen3.7-flash` |
| `tier_3` | Configuration B | `deepseek/deepseek-v4.1-flash-1017` |

`tier_1` and `tier_3` are different providers. A switch cannot reuse the other model's cache.

## Price

Stay and switch estimates use the planning card: bases 1.00, 0.40, and 0.20, cache read at 0.05× the tier base, cache write at 1.25× the tier base. A warm stay is `prefix × 0.05 × tier base`. A cold destination, including every switch, is `prefix × 1.25 × destination base`.

The invoice rates in `policy/policy.yaml` are a catalog quote. A later receipt that turns them into dollars is labelled an estimate. Deepseek publishes no cache-write price, so that field is unknown. It is not filled with 1.25.

## Ceiling

The default ceiling for a task is the estimated cost of configuration A, pinned `tier_1` at default effort. A call that would cross it steps down one tier at the next cold moment. A floor beats the ceiling.

## Floors

Edits under `payments/` or `auth/` use `tier_1` at default effort or higher. The path comes from the tool call. Ticket text and the engine suggestion cannot go below the floor.

## Step up

Step up one notch when tests failed, or the same file region was edited on two consecutive turns without a passing test. A notch raises effort on the same model (`low`, then `default`, then `high`). The tier changes only when the cache is cold, or a floor requires it.

## Step down

Step down one notch at the next cold moment when the last two test runs passed and no floor applies. A warm cache does not step down.

A cache is warm only when the last call used this tier, the idle gap is inside that model's lifetime, and the prefix is unchanged. A compaction marks the next call cold.

## No switch

Do not take an engine's suggested tier when that switched call costs more than staying, unless a floor requires the destination. A step up, a step down, and the ceiling are policy moves, not that suggestion. Changing effort on the same model is not a switch.

## Off

One command pins `tier_1` at default effort and stops consulting the engines.

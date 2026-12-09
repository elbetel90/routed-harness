# How the rules engine suggests

`suggest` in `policy/rules.mjs` looks at the session and returns a tier, an effort, a confidence, and a reason. It calls no model. It does not read the price card, and it does not read ticket text. A path under `payments/` or `auth/` does not change what it returns. `evaluate` in `policy/evaluate.mjs` is the function that accepts or replaces the suggestion.

Warmth is the same `cacheWarm` the policy uses. A compaction, a changed prefix, a different last tier, or an idle gap past 30 minutes makes the call cold.

The notch ladder is the one in `evaluate.mjs`. Effort runs `low`, `default`, `high`. Tiers run `tier_3`, `tier_2`, `tier_1`. One step up raises effort. When effort is already `high` and the cache is cold, the next step is the next tier at `low`. One step down from `tier_1` at `low` is `tier_2` at `high`.

## A warm failure

The current tier is `tier_2` at `default`, tests have failed, and the cache is warm. `suggest` returns `tier_2` at `high`, confidence 0.7, reason `step-up`. The tier does not change, because a warm cache only allows an effort change. Two step-up signals together, a failure and the same region edited twice, use confidence 0.9.

## A cold step-down

The last two test runs passed, the cache is cold, and the current position is `tier_1` at `low`. `suggest` returns `tier_2` at `high`, confidence 0.6, reason `step-down`. The same two passing runs on a warm cache return the current tier and effort, confidence 0.5, reason `stay`.

## A cheap suggestion on a payments path

The current tier is `tier_3`. With no failure and a warm cache, `suggest` stays on `tier_3` at `default`. A warm failure at `tier_3` also stays on `tier_3` and only raises effort. Passing that `tier_3` suggestion into `evaluate` with tool path `payments/settle.py` comes back as `tier_1` at `default`, rule `floor`. The engine advised the cheap tier. The policy did not take the advice.

## What this does not do

There is no Pi hook and no Harbor run. `PREDICTIONS.md` and `interim/` are unchanged. `node --test policy/rules.test.mjs policy/evaluate.test.mjs` is the check: 9 rules cases and the existing 16 policy cases.

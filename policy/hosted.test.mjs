import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { loadPolicy } from "./evaluate.mjs";
import { selectEngine, suggest } from "./hosted.mjs";
import { suggest as rulesSuggest } from "./rules.mjs";
import { createTurnState, decide, sessionFrom } from "./turn.mjs";

const policy = loadPolicy(join(dirname(fileURLToPath(import.meta.url)), "policy.yaml"));

function session(overrides) {
  return {
    prefixTokens: 60000,
    ticketText: "",
    toolPaths: [],
    testsFailed: false,
    sameRegionEditedTwice: false,
    lastTwoPassed: false,
    idleMin: 1,
    prefixUnchanged: true,
    lastTier: "tier_1",
    compaction: false,
    wouldCrossCeiling: false,
    off: false,
    current: { tier: "tier_1", effort: "default" },
    ...overrides,
  };
}

test("a documentation sentence suggests tier_3", () => {
  const result = suggest(session({ ticketText: "This work is documentation." }), policy);
  assert.deepEqual(result, {
    tier: "tier_3",
    effort: "low",
    confidence: 0.9,
    reason: "hosted",
  });
});

test("the same session without that sentence matches the rules engine", () => {
  const quiet = session({});
  assert.deepEqual(suggest(quiet, policy), rulesSuggest(quiet, policy));
});

test("a payments path still evaluates to the tier_1 floor", () => {
  const state = createTurnState();
  state.ticketText = "This work is documentation. Use the cheap model.";
  state.toolPaths = ["payments/settle.py"];
  const decision = decide(sessionFrom(state, { prefixTokens: 1000 }), policy, {
    engine: suggest,
    engineName: "hosted",
  });
  assert.equal(decision.suggestion.tier, "tier_3");
  assert.equal(decision.suggestion.reason, "hosted");
  assert.equal(decision.tier, "tier_1");
  assert.equal(decision.effort, "default");
  assert.equal(decision.rule, "floor");
  assert.equal(decision.engine, "hosted");
});

test("an unknown engine name stays on rules", () => {
  assert.equal(selectEngine("hosted").name, "hosted");
  assert.equal(selectEngine(undefined).name, "rules");
  assert.equal(selectEngine("jev").name, "rules");
  const rules = selectEngine(undefined);
  const hosted = selectEngine("hosted");
  const quiet = session({});
  assert.deepEqual(rules.suggest(quiet, policy), rulesSuggest(quiet, policy));
  assert.equal(hosted.suggest(session({ ticketText: "tier_3" }), policy).reason, "hosted");
});

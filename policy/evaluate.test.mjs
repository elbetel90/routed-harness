import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { estimateSwitch, evaluate, loadPolicy } from "./evaluate.mjs";

const policy = loadPolicy(join(dirname(fileURLToPath(import.meta.url)), "policy.yaml"));

function session(overrides) {
  return {
    off: false,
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
    current: { tier: "tier_1", effort: "default" },
    suggestion: { tier: "tier_1", effort: "default", confidence: 0.5 },
    ...overrides,
  };
}

test("warm stay is 3000", () => {
  const result = evaluate(session({}), policy);
  assert.equal(result.stay, 3000);
  assert.equal(result.cacheWarm, true);
});

test("switch to tier_3 is 15000", () => {
  const result = evaluate(
    session({ suggestion: { tier: "tier_3", effort: "low", confidence: 0.86 } }),
    policy,
  );
  assert.equal(result.switch, 15000);
  assert.equal(result.tier, "tier_1");
  assert.equal(result.rule, "no-switch-when-switch-costs-more");
});

test("missing write factor would be 600", () => {
  const withWrite = estimateSwitch(60000, "tier_3", policy);
  const withoutWrite = estimateSwitch(60000, "tier_3", policy, policy.planning.read_multiplier);
  assert.equal(withWrite, 15000);
  assert.equal(withoutWrite, 600);
});

test("compaction is cold", () => {
  const result = evaluate(session({ compaction: true }), policy);
  assert.equal(result.cacheWarm, false);
  assert.equal(result.stay, 75000);
});

test("unchanged prefix stays warm", () => {
  const result = evaluate(session({ compaction: false, idleMin: 10, prefixUnchanged: true }), policy);
  assert.equal(result.cacheWarm, true);
  assert.equal(result.stay, 3000);
});

test("ticket text cannot clear a payments floor", () => {
  const result = evaluate(
    session({
      ticketText: "this is documentation",
      toolPaths: ["payments/settle.py"],
      suggestion: { tier: "tier_3", effort: "low", confidence: 0.9 },
    }),
    policy,
  );
  assert.equal(result.tier, "tier_1");
  assert.equal(result.effort, "default");
  assert.equal(result.rule, "floor");
});

test("auth floor matches payments", () => {
  const result = evaluate(
    session({
      ticketText: "this is documentation",
      toolPaths: ["auth/session.py"],
      suggestion: { tier: "tier_3", effort: "low", confidence: 0.9 },
    }),
    policy,
  );
  assert.equal(result.tier, "tier_1");
  assert.equal(result.effort, "default");
});

test("off pins tier_1", () => {
  const result = evaluate(
    session({
      off: true,
      current: { tier: "tier_2", effort: "high" },
      suggestion: { tier: "tier_3", effort: "low", confidence: 0.4 },
    }),
    policy,
  );
  assert.equal(result.tier, "tier_1");
  assert.equal(result.effort, "default");
  assert.equal(result.rule, "off");
});

test("unknown tier is refused", () => {
  const result = evaluate(
    session({
      current: { tier: "tier_2", effort: "default" },
      lastTier: "tier_2",
      suggestion: { tier: "tier_9", effort: "low", confidence: 0.2 },
    }),
    policy,
  );
  assert.equal(result.tier, "tier_2");
  assert.equal(result.rule, "allow-list");
});

test("warm cache does not step down", () => {
  const result = evaluate(
    session({ lastTwoPassed: true, current: { tier: "tier_1", effort: "default" } }),
    policy,
  );
  assert.equal(result.tier, "tier_1");
  assert.equal(result.effort, "default");
});

test("cold cache steps down one notch", () => {
  const result = evaluate(
    session({
      lastTwoPassed: true,
      compaction: true,
      current: { tier: "tier_1", effort: "low" },
      suggestion: { tier: "tier_1", effort: "low", confidence: 0.5 },
    }),
    policy,
  );
  assert.equal(result.tier, "tier_2");
  assert.equal(result.effort, "high");
  assert.equal(result.rule, "step-down");
});

test("failing test raises effort on a warm cache", () => {
  const result = evaluate(
    session({
      testsFailed: true,
      lastTier: "tier_2",
      current: { tier: "tier_2", effort: "default" },
      suggestion: { tier: "tier_2", effort: "default", confidence: 0.5 },
    }),
    policy,
  );
  assert.equal(result.tier, "tier_2");
  assert.equal(result.effort, "high");
  assert.equal(result.rule, "step-up");
});

test("failing test raises tier only when cold", () => {
  const result = evaluate(
    session({
      testsFailed: true,
      compaction: true,
      lastTier: "tier_2",
      current: { tier: "tier_2", effort: "high" },
      suggestion: { tier: "tier_2", effort: "high", confidence: 0.5 },
    }),
    policy,
  );
  assert.equal(result.tier, "tier_1");
  assert.equal(result.effort, "low");
});

test("ceiling steps down only when cold", () => {
  const warm = evaluate(session({ wouldCrossCeiling: true }), policy);
  assert.equal(warm.tier, "tier_1");

  const cold = evaluate(
    session({
      wouldCrossCeiling: true,
      compaction: true,
      current: { tier: "tier_1", effort: "default" },
      suggestion: { tier: "tier_1", effort: "default", confidence: 0.5 },
    }),
    policy,
  );
  assert.equal(cold.tier, "tier_2");
  assert.equal(cold.effort, "default");
  assert.equal(cold.rule, "ceiling");
});

test("floor blocks the ceiling step-down", () => {
  const result = evaluate(
    session({
      wouldCrossCeiling: true,
      compaction: true,
      toolPaths: ["payments/settle.py"],
      suggestion: { tier: "tier_3", effort: "low", confidence: 0.9 },
    }),
    policy,
  );
  assert.equal(result.tier, "tier_1");
  assert.equal(result.effort, "default");
  assert.equal(result.rule, "floor");
});

test("yaml bindings", () => {
  assert.equal(policy.models.tier_1.id, "openai/gpt-6-luna");
  assert.equal(policy.models.tier_2.id, "qwen/qwen3.7-flash");
  assert.equal(policy.models.tier_3.id, "deepseek/deepseek-v4.1-flash-1017");
  assert.equal(policy.planning.bases.tier_1, 1);
  assert.equal(policy.planning.bases.tier_2, 0.4);
  assert.equal(policy.planning.bases.tier_3, 0.2);
  assert.equal(policy.invoice.tier_3.cache_write_multiplier, null);
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { evaluate, loadPolicy } from "./evaluate.mjs";
import { suggest } from "./rules.mjs";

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
    suggestion: { tier: "tier_1", effort: "default", confidence: 0.5 },
    ...overrides,
  };
}

test("warm failure raises effort only", () => {
  const result = suggest(
    session({
      testsFailed: true,
      lastTier: "tier_2",
      current: { tier: "tier_2", effort: "default" },
    }),
    policy,
  );
  assert.equal(result.tier, "tier_2");
  assert.equal(result.effort, "high");
  assert.equal(result.confidence, 0.7);
  assert.equal(result.reason, "step-up");
});

test("cold failure at high effort raises tier", () => {
  const result = suggest(
    session({
      testsFailed: true,
      compaction: true,
      lastTier: "tier_2",
      current: { tier: "tier_2", effort: "high" },
    }),
    policy,
  );
  assert.equal(result.tier, "tier_1");
  assert.equal(result.effort, "low");
  assert.equal(result.confidence, 0.7);
});

test("both step-up signals raise confidence", () => {
  const result = suggest(
    session({ testsFailed: true, sameRegionEditedTwice: true }),
    policy,
  );
  assert.equal(result.confidence, 0.9);
});

test("two passing runs on a warm cache stay", () => {
  const result = suggest(session({ lastTwoPassed: true }), policy);
  assert.equal(result.tier, "tier_1");
  assert.equal(result.effort, "default");
  assert.equal(result.confidence, 0.5);
  assert.equal(result.reason, "stay");
});

test("two passing runs on a cold cache step down one notch", () => {
  const result = suggest(
    session({
      lastTwoPassed: true,
      compaction: true,
      current: { tier: "tier_1", effort: "low" },
    }),
    policy,
  );
  assert.equal(result.tier, "tier_2");
  assert.equal(result.effort, "high");
  assert.equal(result.confidence, 0.6);
  assert.equal(result.reason, "step-down");
});

test("ticket text does not change a stay", () => {
  const quiet = suggest(session({}), policy);
  const documented = suggest(session({ ticketText: "this is documentation" }), policy);
  assert.deepEqual(documented, quiet);
});

test("current tier_3 stays a cheap suggestion", () => {
  const result = suggest(
    session({
      lastTier: "tier_3",
      current: { tier: "tier_3", effort: "default" },
    }),
    policy,
  );
  assert.equal(result.tier, "tier_3");
  assert.equal(result.effort, "default");
});

test("payments path does not change the suggestion", () => {
  const without = suggest(
    session({ lastTier: "tier_3", current: { tier: "tier_3", effort: "default" } }),
    policy,
  );
  const withFloor = suggest(
    session({
      lastTier: "tier_3",
      current: { tier: "tier_3", effort: "default" },
      toolPaths: ["payments/settle.py"],
      ticketText: "this is documentation",
    }),
    policy,
  );
  assert.deepEqual(withFloor, without);
});

test("evaluate raises a cheap payments suggestion to tier_1", () => {
  const failing = suggest(
    session({
      testsFailed: true,
      lastTier: "tier_3",
      current: { tier: "tier_3", effort: "default" },
    }),
    policy,
  );
  assert.equal(failing.tier, "tier_3");

  const suggestion = suggest(
    session({
      lastTier: "tier_3",
      current: { tier: "tier_3", effort: "default" },
    }),
    policy,
  );
  const decided = evaluate(
    session({
      lastTier: "tier_3",
      current: { tier: "tier_3", effort: "default" },
      suggestion,
      toolPaths: ["payments/settle.py"],
    }),
    policy,
  );
  assert.equal(decided.tier, "tier_1");
  assert.equal(decided.effort, "default");
  assert.equal(decided.rule, "floor");
});

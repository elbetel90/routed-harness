import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { loadPolicy } from "./evaluate.mjs";
import { formatReceipt, summarize, trialFiles, usageCheck } from "./receipt.mjs";

const policy = loadPolicy(join(dirname(fileURLToPath(import.meta.url)), "policy.yaml"));

function line(overrides) {
  return {
    tier: "tier_1",
    stay: 3000,
    switch: 15000,
    cacheWarm: true,
    input_tokens: 1000,
    output_tokens: 0,
    cached_tokens: 0,
    cache_write_tokens: 0,
    cost: null,
    ...overrides,
  };
}

test("model mix counts each tier", () => {
  const summary = summarize(
    [line({ tier: "tier_1", cost: 0.1 }), line({ tier: "tier_3", cost: 0.2, cacheWarm: false })],
    policy,
  );
  assert.deepEqual(summary.mix, { tier_1: 1, tier_3: 1 });
});

test("hit rate is cached tokens over input tokens", () => {
  const summary = summarize(
    [line({ input_tokens: 100, cached_tokens: 25, cost: 0 }), line({ input_tokens: 100, cached_tokens: 25, cost: 0 })],
    policy,
  );
  assert.equal(summary.hitRate, 0.25);
});

test("provider costs sum when every line has one", () => {
  const summary = summarize([line({ cost: 0.1 }), line({ cost: 0.2 })], policy);
  assert.equal(summary.cost, 0.30000000000000004);
  assert.equal(summary.costLabel, "provider");
  assert.match(formatReceipt(summary), /Cost: .* provider/);
});

test("missing provider cost uses the invoice card and says estimate", () => {
  const summary = summarize([line({ input_tokens: 1_000_000, output_tokens: 0, cached_tokens: 0, cost: null })], policy);
  assert.equal(summary.cost, 0.1);
  assert.equal(summary.costLabel, "estimate");
  assert.match(formatReceipt(summary), /estimate/);
});

test("a tier_3 cache write stays unknown", () => {
  const summary = summarize(
    [line({ tier: "tier_3", cacheWarm: false, cache_write_tokens: 1000, cost: null })],
    policy,
  );
  assert.equal(summary.cost, null);
  assert.equal(summary.costLabel, "unknown");
  assert.equal(summary.unknownWrite, true);
  assert.match(formatReceipt(summary), /Tier 3 cache write has no invoice price/);
});

test("configuration A reprices input and output on tier_1 and is labelled estimate", () => {
  const summary = summarize(
    [line({ tier: "tier_3", input_tokens: 1_000_000, output_tokens: 1_000_000, cost: 0.02 })],
    policy,
  );
  assert.equal(summary.configurationA, 0.6);
  assert.equal(summary.configurationALabel, "estimate");
  assert.match(formatReceipt(summary), /Configuration A: 0.6 estimate/);
});

test("a warm line with no cache read does not match", () => {
  const check = usageCheck(line({ cacheWarm: true, stay: 3000, cached_tokens: 0 }));
  assert.equal(check.matched, false);
  assert.equal(check.reason, "warm read");
});

test("an empty prefix matches a zero cache read and write", () => {
  const check = usageCheck(line({ stay: 0, switch: 0, cached_tokens: 0, cache_write_tokens: 0 }));
  assert.equal(check.matched, true);
  assert.equal(check.reason, "empty prefix");
});

test("a missing usage record is unchecked", () => {
  const check = usageCheck(line({ cached_tokens: null, cache_write_tokens: null }));
  assert.equal(check.matched, null);
});

test("a trial id is a single path segment", () => {
  const files = trialFiles("/policy", "trial_b22");
  assert.equal(files.log, "/policy/trials/trial_b22.jsonl");
  assert.equal(files.receipt, "/policy/trials/trial_b22.receipt.txt");
  assert.throws(() => trialFiles("/policy", "../secret"));
  assert.equal(trialFiles("/policy", "").log, "/policy/decisions.jsonl");
});

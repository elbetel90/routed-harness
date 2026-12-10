import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { loadPolicy } from "./evaluate.mjs";
import { suggest } from "./hosted.mjs";
import { trialFiles } from "./receipt.mjs";
import { subtaskArgs, subtaskEnv, subtaskSpec } from "./subtask.mjs";
import { createTurnState, decide, decisionLine, sessionFrom } from "./turn.mjs";

const policy = loadPolicy(join(dirname(fileURLToPath(import.meta.url)), "policy.yaml"));
const extensionPath = "/workspace/policy/extension.mjs";
const sentence = "This work is documentation.";

test("an empty spec is rejected and a sentence is the only prompt", () => {
  assert.throws(() => subtaskSpec("  "), /empty spec/);
  const spec = subtaskSpec(`  ${sentence}  `);
  assert.equal(spec, sentence);
  const args = subtaskArgs({
    spec,
    extensionPath,
    provider: "openrouter",
    model: "nvidia/nemotron-3-ultra-550b-a55b:free",
  });
  assert.equal(args.filter((arg) => arg === spec).length, 1);
  assert.equal(args.at(-1), spec);
  assert.ok(args.includes("--no-session"));
  assert.equal(args.includes("--session"), false);
  assert.equal(args.some((arg) => arg.endsWith(".jsonl")), false);
});

test("the child env selects a fresh trial log", () => {
  const child = subtaskEnv({ ROUTE_TRIAL: "alpha" });
  assert.equal(child.ROUTE_SUBTASK, "1");
  assert.equal(child.ROUTE_TRIAL, "alpha-sub");
  assert.equal(trialFiles("/policy", child.ROUTE_TRIAL).log, "/policy/trials/alpha-sub.jsonl");
  const plain = subtaskEnv({});
  assert.equal(plain.ROUTE_SUBTASK, "1");
  assert.equal(plain.ROUTE_TRIAL, "subtask");
  assert.equal(trialFiles("/policy", plain.ROUTE_TRIAL).log, "/policy/trials/subtask.jsonl");
});

test("a fresh sub-task is cold and the same session without the flag stays warm", () => {
  const previous = process.env.ROUTE_SUBTASK;
  try {
    process.env.ROUTE_SUBTASK = "1";
    const state = createTurnState();
    state.ticketText = sentence;
    const cold = sessionFrom(state, { prefixTokens: 60000 });
    const coldDecision = decide(cold, policy, { engine: suggest, engineName: "hosted" });
    assert.equal(cold.freshContext, true);
    assert.equal(coldDecision.cacheWarm, false);
    assert.equal(coldDecision.stay, 75000);
    assert.equal(coldDecision.switch, 15000);
    assert.equal(coldDecision.tier, "tier_3");
    assert.equal(coldDecision.rule, "suggestion");
    assert.equal(decisionLine(coldDecision).freshContext, true);

    state.lastTier = "tier_1";
    const later = sessionFrom(state, { prefixTokens: 60000 });
    assert.equal(later.freshContext, false);
    assert.equal(decide(later, policy).cacheWarm, true);
    assert.equal(decide(later, policy).stay, 3000);

    delete process.env.ROUTE_SUBTASK;
    const warm = sessionFrom(createTurnState(), { prefixTokens: 60000 });
    warm.ticketText = sentence;
    const warmDecision = decide(warm, policy, { engine: suggest, engineName: "hosted" });
    assert.equal(warm.freshContext, false);
    assert.equal(warmDecision.cacheWarm, true);
    assert.equal(warmDecision.stay, 3000);
    assert.equal(warmDecision.switch, 15000);
    assert.equal(warmDecision.tier, "tier_1");
    assert.equal(warmDecision.rule, "no-switch-when-switch-costs-more");
    assert.equal(decisionLine(warmDecision).freshContext, false);
  } finally {
    if (previous === undefined) delete process.env.ROUTE_SUBTASK;
    else process.env.ROUTE_SUBTASK = previous;
  }
});

test("a child session does not inherit a payments path", () => {
  const parent = createTurnState();
  parent.toolPaths = ["payments/settle.py"];
  const child = createTurnState();
  child.ticketText = sentence;
  const session = sessionFrom(child, { prefixTokens: 60000 });
  const decision = decide(session, policy, { engine: suggest, engineName: "hosted" });
  assert.deepEqual(session.toolPaths, []);
  assert.deepEqual(parent.toolPaths, ["payments/settle.py"]);
  assert.notEqual(decision.rule, "floor");
});

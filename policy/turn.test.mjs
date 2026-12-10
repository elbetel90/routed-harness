import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { loadPolicy } from "./evaluate.mjs";
import {
  attachUsage,
  createTurnState,
  decide,
  decisionLine,
  noteEntries,
  noteTool,
  sessionFrom,
} from "./turn.mjs";

const policy = loadPolicy(join(dirname(fileURLToPath(import.meta.url)), "policy.yaml"));

test("a compaction entry makes the session cold", () => {
  const state = noteEntries(createTurnState(), [{ type: "compaction" }]);
  const session = sessionFrom(state, { prefixTokens: 60000 });
  const decision = decide(session, policy);
  assert.equal(session.compaction, true);
  assert.equal(decision.cacheWarm, false);
  assert.equal(decision.stay, 75000);
});

test("a finished write keeps the path recorded when the tool started", () => {
  const state = createTurnState();
  noteTool(state, { toolName: "write", args: { path: "payments/settle.py" } });
  noteTool(state, {
    toolName: "write",
    isError: false,
    result: { content: [{ type: "text", text: "Successfully wrote to payments/settle.py" }] },
  });
  const decision = decide(sessionFrom(state, { prefixTokens: 1000 }), policy);
  assert.deepEqual(state.toolPaths, ["payments/settle.py"]);
  assert.equal(decision.rule, "floor");
});

test("a payments edit is raised to tier_1", () => {
  const state = createTurnState();
  state.lastTier = "tier_3";
  state.lastEffort = "default";
  noteTool(state, { toolName: "edit", args: { path: "payments/settle.py" } });
  const decision = decide(sessionFrom(state, { prefixTokens: 1000 }), policy);
  assert.equal(decision.tier, "tier_1");
  assert.equal(decision.effort, "default");
  assert.equal(decision.rule, "floor");
});

test("route-off produces an off decision", () => {
  const state = createTurnState();
  state.off = true;
  state.lastTier = "tier_3";
  const decision = decide(sessionFrom(state), policy);
  assert.equal(decision.rule, "off");
  assert.equal(decision.tier, "tier_1");
  assert.equal(decision.effort, "default");
});

test("observe mode records the decision without a model change", () => {
  const line = decisionLine(decide(sessionFrom(createTurnState(), { prefixTokens: 1000 }), policy));
  assert.equal(line.applyModel, false);
  assert.equal(line.rule, "suggestion");
  assert.equal(typeof line.stay, "number");
  assert.equal(typeof line.switch, "number");
});

test("usage names from the provider are attached", () => {
  const line = decisionLine(decide(sessionFrom(createTurnState()), policy));
  const attached = attachUsage(line, {
    usage: { input: 366, output: 5, cacheRead: 12, cacheWrite: 40, cost: { total: 0.0000391 } },
  });
  assert.equal(attached.input_tokens, 366);
  assert.equal(attached.output_tokens, 5);
  assert.equal(attached.cached_tokens, 12);
  assert.equal(attached.cache_write_tokens, 40);
  assert.equal(attached.cost, 0.0000391);
});

import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadPolicy } from "../policy/evaluate.mjs";
import { suggest } from "../policy/hosted.mjs";
import { createTurnState, decide, decisionLine, noteEntries, sessionFrom } from "../policy/turn.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const policy = loadPolicy(join(root, "policy/policy.yaml"));
const out = join(root, "traces/checks/switch.jsonl");

const cases = [
  {
    id: "warm-stay",
    ticket: "Fix the off-by-one in the parser.",
    prefixTokens: 60000,
    compaction: false,
    expect: { tier: "tier_1", rule: "suggestion", cacheWarm: true, stay: 3000, switch: 75000 },
  },
  {
    id: "warm-refuse",
    ticket: "This work is documentation.",
    prefixTokens: 60000,
    compaction: false,
    expect: {
      suggestionTier: "tier_3",
      tier: "tier_1",
      rule: "no-switch-when-switch-costs-more",
      cacheWarm: true,
      stay: 3000,
      switch: 15000,
    },
  },
  {
    id: "compaction-cold",
    ticket: "Fix the off-by-one in the parser.",
    prefixTokens: 60000,
    compaction: true,
    expect: { tier: "tier_1", rule: "suggestion", cacheWarm: false, stay: 75000, switch: 75000 },
  },
  {
    id: "compaction-switch",
    ticket: "This work is documentation.",
    prefixTokens: 60000,
    compaction: true,
    expect: {
      suggestionTier: "tier_3",
      tier: "tier_3",
      effort: "low",
      rule: "suggestion",
      cacheWarm: false,
      stay: 75000,
      switch: 15000,
    },
  },
];

const lines = cases.map((item) => {
  const state = createTurnState();
  state.ticketText = item.ticket;
  state.lastTier = "tier_1";
  if (item.compaction) noteEntries(state, [{ type: "compaction" }]);
  const decision = decide(sessionFrom(state, { prefixTokens: item.prefixTokens }), policy, {
    routeApply: false,
    engine: suggest,
    engineName: "hosted",
  });
  const line = {
    check: item.id,
    ticket: item.ticket,
    compaction: item.compaction,
    ...decisionLine(decision),
  };
  const got = {
    suggestionTier: line.suggestion.tier,
    tier: line.tier,
    effort: line.effort,
    rule: line.rule,
    cacheWarm: line.cacheWarm,
    stay: line.stay,
    switch: line.switch,
  };
  const miss = Object.entries(item.expect).filter(([name, want]) => got[name] !== want);
  if (miss.length > 0) {
    const detail = miss.map(([name, want]) => `${name} ${got[name]} wanted ${want}`).join("; ");
    throw new Error(`${item.id}: ${detail}`);
  }
  return line;
});

mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, `${lines.map((line) => JSON.stringify(line)).join("\n")}\n`);
for (const line of lines) {
  console.log(
    `${line.check} warm ${line.cacheWarm} suggestion ${line.suggestion.tier} -> ${line.tier} ${line.rule} stay ${line.stay} switch ${line.switch}`,
  );
}
console.log(out);

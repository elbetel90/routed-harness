import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadPolicy } from "./evaluate.mjs";
import {
  attachUsage,
  createTurnState,
  decide,
  decisionLine,
  noteEntries,
  noteTool,
  sessionFrom,
  thinkingLevel,
} from "./turn.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const policy = loadPolicy(join(here, "policy.yaml"));
const logPath = join(here, "decisions.jsonl");
const state = createTurnState();
let pending = null;

export default function (pi) {
  pi.on("turn_start", async (_event, ctx) => {
    const entries = ctx.sessionManager?.getEntries?.() ?? [];
    noteEntries(state, entries);
    const usage = ctx.getContextUsage?.();
    const session = sessionFrom(state, { prefixTokens: usage?.tokens ?? 0 });
    const routeApply = process.env.ROUTE_APPLY === "1";
    const decision = decide(session, policy, { routeApply });
    let line = decisionLine(decision);
    if (routeApply) {
      const applied = await applyModel(pi, ctx, decision, policy);
      line = { ...line, applyModel: applied.changed, applyError: applied.error };
    }
    appendFileSync(logPath, `${JSON.stringify(line)}\n`);
    pending = line;
    state.lastTier = decision.tier;
    state.lastEffort = decision.effort;
    state.lastCallAt = Date.now();
    state.compaction = false;
  });

  pi.on("tool_execution_start", async (event) => {
    noteTool(state, event);
  });

  pi.on("tool_execution_end", async (event) => {
    noteTool(state, event);
  });

  pi.on("after_provider_response", async (event) => {
    pending = rewriteLast(attachUsage(pending, event));
  });

  pi.on("message_end", async (event) => {
    if (event.message?.role !== "assistant") return;
    pending = rewriteLast(attachUsage(pending, event.message));
  });

  pi.registerCommand("route", {
    description: "Print the routing decisions",
    handler: async (_args, ctx) => {
      const text = readFileSync(logPath, "utf8").trim();
      ctx.ui.notify(text || "No decisions yet.", "info");
    },
  });

  pi.registerCommand("route-off", {
    description: "Pin tier_1 and stop consulting the engine",
    handler: async (_args, ctx) => {
      state.off = true;
      ctx.ui.notify("Routing off. Next call pins tier_1 at default effort.", "info");
    },
  });
}

async function applyModel(pi, ctx, decision, loaded) {
  const tier = loaded.models[decision.tier];
  const model = ctx.modelRegistry?.find?.("openrouter", tier?.id);
  if (!model) {
    return { changed: false, error: `unknown model for ${decision.tier}` };
  }
  const changed = await pi.setModel(model);
  if (!changed) return { changed: false, error: "setModel declined" };
  pi.setThinkingLevel(thinkingLevel(decision.effort));
  return { changed: true, error: null };
}

function rewriteLast(line) {
  if (!line) return line;
  const raw = readFileSync(logPath, "utf8");
  const rows = raw.split("\n").filter((row) => row.length > 0);
  if (rows.length === 0) return line;
  rows[rows.length - 1] = JSON.stringify(line);
  writeFileSync(logPath, `${rows.join("\n")}\n`);
  return line;
}

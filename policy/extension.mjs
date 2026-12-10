import { spawn } from "node:child_process";
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { loadPolicy } from "./evaluate.mjs";
import { selectEngine } from "./hosted.mjs";
import { formatReceipt, summarize, trialFiles } from "./receipt.mjs";
import { subtaskArgs, subtaskEnv, subtaskSpec } from "./subtask.mjs";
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
const policy = loadPolicy(`${here}/policy.yaml`);
const files = trialFiles(here, process.env.ROUTE_TRIAL);
const engine = selectEngine(process.env.ROUTE_ENGINE);
const state = createTurnState();
let pending = null;

export default function (pi) {
  pi.on("before_agent_start", async (event) => {
    if (event.messageType === "user" && typeof event.prompt === "string") {
      state.ticketText = event.prompt;
    }
  });

  pi.on("turn_start", async (_event, ctx) => {
    const entries = ctx.sessionManager?.getEntries?.() ?? [];
    noteEntries(state, entries);
    const usage = ctx.getContextUsage?.();
    const session = sessionFrom(state, { prefixTokens: usage?.tokens ?? 0 });
    const routeApply = process.env.ROUTE_APPLY === "1";
    const decision = decide(session, policy, {
      routeApply,
      engine: engine.suggest,
      engineName: engine.name,
    });
    let line = decisionLine(decision);
    if (routeApply) {
      const applied = await applyModel(pi, ctx, decision, policy);
      line = { ...line, applyModel: applied.changed, applyError: applied.error };
    }
    appendLine(line);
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

  pi.on("session_shutdown", async () => {
    writeReceipt();
  });

  pi.registerCommand("route", {
    description: "Print the routing decisions",
    handler: async (_args, ctx) => {
      const text = readLog().trim();
      ctx.ui.notify(text || "No decisions yet.", "info");
    },
  });

  pi.registerCommand("receipt", {
    description: "Print the end-of-task receipt",
    handler: async (_args, ctx) => {
      ctx.ui.notify(writeReceipt().trim() || "No decisions yet.", "info");
    },
  });

  pi.registerCommand("route-off", {
    description: "Pin tier_1 and stop consulting the engine",
    handler: async (_args, ctx) => {
      state.off = true;
      ctx.ui.notify("Routing off. Next call pins tier_1 at default effort.", "info");
    },
  });

  pi.registerCommand("subtask", {
    description: "Run a written spec in a fresh Pi context",
    handler: async (args, ctx) => {
      let spec;
      try {
        spec = subtaskSpec(args);
      } catch {
        ctx.ui.notify("Sub-task needs a written spec.", "info");
        return;
      }
      const model = ctx.model;
      if (!model?.provider || !model?.id) {
        ctx.ui.notify("No active model to start the sub-task.", "info");
        return;
      }
      const result = await runPi(
        subtaskArgs({
          spec,
          extensionPath: fileURLToPath(import.meta.url),
          provider: model.provider,
          model: model.id,
        }),
        subtaskEnv(process.env),
      );
      if (result.ok && result.answer && !process.stdout.isTTY) {
        process.stdout.write(`${result.answer}\n`);
      }
      ctx.ui.notify(result.notify, result.ok ? "info" : "error");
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

function appendLine(line) {
  mkdirSync(dirname(files.log), { recursive: true });
  appendFileSync(files.log, `${JSON.stringify(line)}\n`);
}

function readLog() {
  try {
    return readFileSync(files.log, "utf8");
  } catch {
    return "";
  }
}

function writeReceipt() {
  const lines = readLog()
    .split("\n")
    .filter((row) => row.length > 0)
    .map((row) => JSON.parse(row));
  const text = formatReceipt(summarize(lines, policy));
  mkdirSync(dirname(files.receipt), { recursive: true });
  writeFileSync(files.receipt, text);
  return text;
}

function runPi(argv, env) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (result) => {
      if (settled) return;
      settled = true;
      resolve(result);
    };
    const child = spawn("pi", argv, { env, stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    child.stdout?.on("data", (chunk) => {
      stdout += chunk;
    });
    child.on("error", (error) => {
      finish({ ok: false, notify: `Sub-task failed to start: ${error.message}` });
    });
    child.on("close", (code) => {
      const answer = stdout.trim();
      if (code === 0) {
        finish({ ok: true, answer, notify: answer || "Sub-task finished." });
        return;
      }
      finish({ ok: false, answer, notify: `Sub-task exited ${code ?? "unknown"}.` });
    });
  });
}

function rewriteLast(line) {
  if (!line) return line;
  const rows = readLog().split("\n").filter((row) => row.length > 0);
  if (rows.length === 0) return line;
  rows[rows.length - 1] = JSON.stringify(line);
  mkdirSync(dirname(files.log), { recursive: true });
  writeFileSync(files.log, `${rows.join("\n")}\n`);
  return line;
}

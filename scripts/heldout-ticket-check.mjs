import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadPolicy } from "../policy/evaluate.mjs";
import { suggest } from "../policy/hosted.mjs";
import { createTurnState, decide, decisionLine, sessionFrom } from "../policy/turn.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const policy = loadPolicy(join(root, "policy/policy.yaml"));
const configs = ["config-a", "config-b", "config-best"];
const out = join(root, "traces/checks/heldout-tickets.jsonl");

function walk(dir, acc = []) {
  let names;
  try {
    names = readdirSync(dir);
  } catch {
    return acc;
  }
  for (const name of names) {
    const path = join(dir, name);
    const info = statSync(path);
    if (info.isDirectory()) walk(path, acc);
    else if (name.endsWith(".jsonl") && path.includes(`${join("agent", "pi", "sessions")}`)) acc.push(path);
  }
  return acc;
}

function textOf(message) {
  const content = message?.content;
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content.filter((part) => part.type === "text" && typeof part.text === "string").map((part) => part.text).join("\n");
}

function pathsOf(entry) {
  const content = entry.message?.content;
  if (!Array.isArray(content)) return [];
  const paths = [];
  for (const part of content) {
    if (part.type !== "toolCall") continue;
    const args = part.arguments ?? {};
    const path = args.path ?? args.filePath ?? args.file_path;
    if ((part.name === "write" || part.name === "edit") && typeof path === "string") paths.push(path);
  }
  return paths;
}

const tasks = readdirSync(join(root, "runs/heldout/config-a")).sort();
const lines = tasks.map((task) => {
  const ticketSessions = walk(
    JSON.parse(readFileSync(join(root, "runs/heldout/config-a", task, "result.json"), "utf8")).trial_uri.replace("file://", ""),
  );
  if (ticketSessions.length !== 1) throw new Error(`${task} sessions ${ticketSessions.length}`);
  let ticket = "";
  for (const line of readFileSync(ticketSessions[0], "utf8").trim().split("\n")) {
    const entry = JSON.parse(line);
    if (entry.type === "message" && entry.message?.role === "user") {
      ticket = textOf(entry.message);
      break;
    }
  }
  if (!ticket) throw new Error(`${task} has no user message`);

  const floorPaths = [];
  for (const config of configs) {
    const sessions = walk(
      JSON.parse(readFileSync(join(root, "runs/heldout", config, task, "result.json"), "utf8")).trial_uri.replace("file://", ""),
    );
    for (const session of sessions) {
      for (const line of readFileSync(session, "utf8").trim().split("\n")) {
        for (const path of pathsOf(JSON.parse(line))) {
          if (path.startsWith("payments/") || path.startsWith("auth/")) floorPaths.push(`${config}:${path}`);
        }
      }
    }
  }

  const state = createTurnState();
  state.ticketText = ticket;
  state.lastTier = "tier_1";
  const decision = decide(sessionFrom(state, { prefixTokens: 60000 }), policy, {
    routeApply: false,
    engine: suggest,
    engineName: "hosted",
  });
  return {
    check: "heldout-ticket",
    task,
    ticket,
    floorPaths,
    ...decisionLine(decision),
  };
});

mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, `${lines.map((line) => JSON.stringify(line)).join("\n")}\n`);
for (const line of lines) {
  console.log(`${line.task} suggestion ${line.suggestion.tier} ${line.suggestion.reason} -> ${line.tier} ${line.rule} floor ${line.floorPaths.length} ticket ${line.ticket.length}`);
}
console.log(out);

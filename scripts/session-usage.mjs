import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const configs = ["config-a", "config-b", "config-best"];

function walk(dir, acc = []) {
  let names;
  try {
    names = readdirSync(dir);
  } catch {
    return acc;
  }
  for (const name of names) {
    const path = join(dir, name);
    let info;
    try {
      info = statSync(path);
    } catch {
      continue;
    }
    if (info.isDirectory()) walk(path, acc);
    else if (name.endsWith(".jsonl") && path.includes(`${join("agent", "pi", "sessions")}`)) acc.push(path);
  }
  return acc;
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid];
  return (sorted[mid - 1] + sorted[mid]) / 2;
}

function p90(values) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.ceil(0.9 * sorted.length) - 1];
}

function callsFromSession(path) {
  const calls = [];
  for (const line of readFileSync(path, "utf8").trim().split("\n")) {
    const entry = JSON.parse(line);
    const usage = entry.message?.usage;
    if (entry.type !== "message" || entry.message?.role !== "assistant" || typeof usage?.cost?.total !== "number") {
      continue;
    }
    if (typeof entry.message.durationMs !== "number") {
      throw new Error(`${path} has a priced assistant message with no durationMs`);
    }
    calls.push({
      duration_ms: entry.message.durationMs,
      input: usage.cost.input,
      output: usage.cost.output,
      cache_read: usage.cost.cacheRead,
      cache_write: usage.cost.cacheWrite,
      total: usage.cost.total,
      input_tokens: usage.input,
      output_tokens: usage.output,
    });
  }
  return calls;
}

const summary = [];
for (const config of configs) {
  const configDir = join(root, "runs/heldout", config);
  for (const task of readdirSync(configDir).sort()) {
    const result = JSON.parse(readFileSync(join(configDir, task, "result.json"), "utf8"));
    const sessions = walk(result.trial_uri.replace("file://", ""));
    if (sessions.length !== 1) throw new Error(`${config} ${task} has ${sessions.length} sessions`);
    const calls = callsFromSession(sessions[0]);
    const decisions = readFileSync(join(root, "traces/heldout", config, `${task}.jsonl`), "utf8")
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line))
      .filter((line) => line.record !== "outcome");
    if (calls.length !== decisions.length) {
      throw new Error(`${config} ${task} calls ${calls.length} decisions ${decisions.length}`);
    }
    calls.forEach((call, index) => {
      const decision = decisions[index];
      if (call.input_tokens !== decision.input_tokens || call.output_tokens !== decision.output_tokens) {
        throw new Error(`${config} ${task} line ${index + 1} tokens do not match the decision`);
      }
    });
    const body = `${calls.map((call) => JSON.stringify(call)).join("\n")}\n`;
    writeFileSync(join(configDir, task, "calls.jsonl"), body);
    const durations = calls.map((call) => call.duration_ms);
    const sum = (key) => calls.reduce((total, call) => total + call[key], 0);
    summary.push({
      config,
      task,
      n: calls.length,
      median_ms: median(durations),
      p90_ms: p90(durations),
      sum_ms: durations.reduce((total, value) => total + value, 0),
      input: sum("input"),
      output: sum("output"),
      cache_read: sum("cache_read"),
      cache_write: sum("cache_write"),
      total: sum("total"),
      cost_usd: result.agent_result.cost_usd,
    });
  }
}

for (const config of configs) {
  const rows = summary.filter((row) => row.config === config);
  const durations = rows.flatMap((row) => {
    const text = readFileSync(join(root, "runs/heldout", row.config, row.task, "calls.jsonl"), "utf8");
    return text.trim().split("\n").map((line) => JSON.parse(line).duration_ms);
  });
  console.log(JSON.stringify({
    config,
    n: durations.length,
    median_ms: median(durations),
    p90_ms: p90(durations),
    input: rows.reduce((total, row) => total + row.input, 0),
    output: rows.reduce((total, row) => total + row.output, 0),
    cache_read: rows.reduce((total, row) => total + row.cache_read, 0),
    cache_write: rows.reduce((total, row) => total + row.cache_write, 0),
    total: rows.reduce((total, row) => total + row.total, 0),
  }));
}
for (const row of summary) console.log(JSON.stringify(row));

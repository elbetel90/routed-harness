import { evaluate } from "./evaluate.mjs";
import { suggest } from "./rules.mjs";

export function createTurnState() {
  return {
    off: false,
    toolPaths: [],
    testsFailed: false,
    passStreak: 0,
    sameRegionEditedTwice: false,
    lastTier: null,
    lastEffort: "default",
    lastCallAt: null,
    compaction: false,
    prefixUnchanged: true,
    lastPath: null,
    ticketText: "",
  };
}

export function noteTool(state, event) {
  const name = event.toolName;
  const args = event.args ?? event.result?.args ?? {};
  const path = args.path ?? args.filePath ?? args.file_path;
  if ((name === "write" || name === "edit") && typeof path === "string") {
    state.sameRegionEditedTwice = state.lastPath === path;
    state.lastPath = path;
    state.toolPaths = [...state.toolPaths, path];
  }
  if (name === "bash") {
    const exitCode = event.result?.details?.exitCode ?? event.result?.exitCode;
    const failed = event.isError === true || (typeof exitCode === "number" && exitCode !== 0);
    if (failed) {
      state.testsFailed = true;
      state.passStreak = 0;
    } else {
      state.passStreak += 1;
    }
  }
  return state;
}

export function noteEntries(state, entries) {
  state.compaction = (entries ?? []).some(isCompaction);
  return state;
}

export function sessionFrom(state, { prefixTokens = 0, now = Date.now() } = {}) {
  const idleMin = state.lastCallAt == null ? 0 : (now - state.lastCallAt) / 60000;
  const tier = state.lastTier ?? "tier_1";
  const freshContext = process.env.ROUTE_SUBTASK === "1" && state.lastTier == null;
  return {
    off: state.off,
    prefixTokens,
    ticketText: state.ticketText ?? "",
    toolPaths: state.toolPaths,
    testsFailed: state.testsFailed,
    sameRegionEditedTwice: state.sameRegionEditedTwice,
    lastTwoPassed: state.passStreak >= 2,
    idleMin,
    prefixUnchanged: state.prefixUnchanged && !state.compaction,
    lastTier: tier,
    compaction: state.compaction,
    freshContext,
    wouldCrossCeiling: false,
    current: { tier, effort: state.lastEffort },
  };
}

export function decide(session, policy, { routeApply = false, engine = suggest, engineName = "rules" } = {}) {
  const suggestion = session.off
    ? { tier: session.current.tier, effort: session.current.effort, confidence: 1, reason: "off" }
    : engine(session, policy);
  const decision = evaluate({ ...session, suggestion }, policy);
  return {
    ...decision,
    suggestion,
    applyModel: routeApply === true,
    engine: engineName,
    freshContext: session.freshContext === true,
  };
}

export function decisionLine(decision) {
  return {
    suggestion: {
      tier: decision.suggestion.tier,
      effort: decision.suggestion.effort,
      confidence: decision.suggestion.confidence,
      reason: decision.suggestion.reason,
    },
    engine: decision.engine ?? "rules",
    rule: decision.rule,
    stay: decision.stay,
    switch: decision.switch,
    tier: decision.tier,
    effort: decision.effort,
    cacheWarm: decision.cacheWarm,
    freshContext: decision.freshContext === true,
    applyModel: decision.applyModel === true,
    input_tokens: null,
    output_tokens: null,
    cached_tokens: null,
    cache_write_tokens: null,
    cost: null,
  };
}

export function attachUsage(line, source) {
  const usage = findUsage(source);
  if (!usage) return line;
  const cached = firstNumber(usage, ["cached_tokens", "cache_read_tokens", "cacheRead", "cachedTokens"]);
  const written = firstNumber(usage, ["cache_write_tokens", "cacheWrite", "cache_creation_input_tokens"]);
  const input = firstNumber(usage, ["input", "input_tokens", "inputTokens", "prompt_tokens"]);
  const output = firstNumber(usage, ["output", "output_tokens", "outputTokens", "completion_tokens"]);
  const cost = typeof usage.cost?.total === "number" ? usage.cost.total : firstNumber(usage, ["cost"]);
  return {
    ...line,
    input_tokens: input ?? line.input_tokens,
    output_tokens: output ?? line.output_tokens,
    cached_tokens: cached ?? line.cached_tokens,
    cache_write_tokens: written ?? line.cache_write_tokens,
    cost: cost ?? line.cost,
  };
}

export function thinkingLevel(effort) {
  if (effort === "low") return "low";
  if (effort === "high") return "high";
  return "medium";
}

function isCompaction(entry) {
  if (!entry || typeof entry !== "object") return false;
  return entry.type === "compaction" || entry.event === "CompactionEntry" || entry.customType === "compaction";
}

function findUsage(source) {
  if (!source || typeof source !== "object") return null;
  if (source.usage && typeof source.usage === "object") return source.usage;
  if (source.message?.usage && typeof source.message.usage === "object") return source.message.usage;
  return null;
}

function firstNumber(usage, keys) {
  for (const key of keys) {
    const value = usage[key];
    if (typeof value === "number") return value;
  }
  return null;
}

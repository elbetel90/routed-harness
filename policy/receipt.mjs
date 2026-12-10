import { join } from "node:path";

const TRIAL_ID = /^[A-Za-z0-9._-]+$/;

export function trialFiles(dir, trial) {
  if (trial == null || trial === "") {
    return { log: join(dir, "decisions.jsonl"), receipt: join(dir, "receipt.txt") };
  }
  if (!TRIAL_ID.test(trial)) throw new Error("unsafe trial id");
  return {
    log: join(dir, "trials", `${trial}.jsonl`),
    receipt: join(dir, "trials", `${trial}.receipt.txt`),
  };
}

export function usageCheck(line) {
  const cached = line.cached_tokens;
  const written = line.cache_write_tokens;
  if (cached == null && written == null) return { matched: null, reason: "no usage" };
  if (line.stay === 0 && line.switch === 0) {
    return {
      matched: (cached ?? 0) === 0 && (written ?? 0) === 0,
      reason: "empty prefix",
    };
  }
  if (line.cacheWarm) {
    if (cached == null) return { matched: null, reason: "no usage" };
    return { matched: cached > 0, reason: "warm read" };
  }
  if (written == null) return { matched: null, reason: "no usage" };
  return { matched: written > 0, reason: "cold write" };
}

export function summarize(lines, policy) {
  const mix = {};
  let cached = 0;
  let input = 0;
  let sawInput = false;
  let provider = 0;
  let everyCost = lines.length > 0;
  let unknownWrite = false;
  let invoice = 0;
  let configurationA = 0;
  let sawTokens = false;

  for (const line of lines) {
    mix[line.tier] = (mix[line.tier] ?? 0) + 1;
    if (typeof line.input_tokens === "number") {
      sawInput = true;
      input += line.input_tokens;
    }
    if (typeof line.cached_tokens === "number") cached += line.cached_tokens;
    if (typeof line.cost === "number") provider += line.cost;
    else everyCost = false;

    const priced = invoiceDollars(line, policy.invoice[line.tier]);
    if (priced.unknown) unknownWrite = true;
    else invoice += priced.dollars;

    const frontier = invoiceDollars(
      { ...line, cached_tokens: 0, cache_write_tokens: 0 },
      policy.invoice.tier_1,
    );
    if (frontier.sawTokens) {
      sawTokens = true;
      configurationA += frontier.dollars;
    }
  }

  const checks = lines.map((line, index) => ({ index: index + 1, ...usageCheck(line) }));
  let cost = null;
  let costLabel = "unknown";
  if (everyCost) {
    cost = provider;
    costLabel = "provider";
  } else if (!unknownWrite) {
    cost = invoice;
    costLabel = "estimate";
  }

  return {
    mix,
    cost,
    costLabel,
    hitRate: sawInput && input > 0 ? cached / input : null,
    configurationA: sawTokens ? configurationA : null,
    configurationALabel: "estimate",
    unknownWrite,
    checks,
  };
}

export function formatReceipt(summary) {
  const mix = Object.entries(summary.mix)
    .map(([tier, count]) => `${tier} ${count}`)
    .join(", ");
  const cost = summary.cost == null ? "unknown" : `${summary.cost} ${summary.costLabel}`;
  const hit = summary.hitRate == null ? "unknown" : String(summary.hitRate);
  const configurationA = summary.configurationA == null ? "unknown" : `${summary.configurationA} estimate`;
  const misses = summary.checks.filter((check) => check.matched === false);
  const rows = [
    `Model mix: ${mix || "none"}`,
    `Cost: ${cost}`,
    `Hit rate: ${hit}`,
    `Configuration A: ${configurationA}`,
  ];
  if (summary.unknownWrite) rows.push("Tier 3 cache write has no invoice price.");
  if (misses.length === 0) rows.push("Checks: matched");
  else rows.push(`Checks: ${misses.map((check) => `line ${check.index} ${check.reason}`).join("; ")}`);
  return `${rows.join("\n")}\n`;
}

function invoiceDollars(line, rates) {
  if (!rates) return { dollars: 0, unknown: false, sawTokens: false };
  const input = line.input_tokens;
  const output = line.output_tokens;
  const cached = line.cached_tokens ?? 0;
  const written = line.cache_write_tokens ?? 0;
  const sawTokens = typeof input === "number" || typeof output === "number" || cached > 0 || written > 0;
  if (written > 0 && rates.cache_write_multiplier == null) return { dollars: 0, unknown: true, sawTokens };
  const uncached = typeof input === "number" ? Math.max(0, input - cached - written) : 0;
  let dollars = (uncached * rates.input) / 1e6;
  dollars += (cached * rates.input * rates.cache_read_multiplier) / 1e6;
  if (written > 0) dollars += (written * rates.input * rates.cache_write_multiplier) / 1e6;
  if (typeof output === "number") dollars += (output * rates.output) / 1e6;
  return { dollars, unknown: false, sawTokens };
}

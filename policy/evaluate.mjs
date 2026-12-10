import { readFileSync } from "node:fs";

export function loadPolicy(path) {
  return parsePolicy(readFileSync(path, "utf8"));
}

export function parsePolicy(text) {
  const lines = text.split("\n");
  const root = {};
  const stack = [{ indent: -1, value: root }];

  function nextContent(index) {
    for (let j = index + 1; j < lines.length; j += 1) {
      const trimmed = lines[j].trim();
      if (trimmed && !trimmed.startsWith("#")) return lines[j];
    }
    return "";
  }

  for (let i = 0; i < lines.length; i += 1) {
    const raw = lines[i];
    const trimmed = raw.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const indent = raw.match(/^ */)[0].length;
    while (stack.length > 1 && indent <= stack[stack.length - 1].indent) stack.pop();
    const parent = stack[stack.length - 1].value;

    if (trimmed.startsWith("- ")) {
      parent.push(coerce(trimmed.slice(2)));
      continue;
    }

    const colon = trimmed.indexOf(":");
    const key = trimmed.slice(0, colon).trim();
    const rest = trimmed.slice(colon + 1).trim();
    if (rest === "") {
      const upcoming = nextContent(i).trim();
      const child = upcoming.startsWith("- ") ? [] : {};
      parent[key] = child;
      stack.push({ indent, value: child });
    } else {
      parent[key] = coerce(rest);
    }
  }
  return root;
}

function coerce(value) {
  if (value === "null" || value === "~") return null;
  if (value === "true") return true;
  if (value === "false") return false;
  if (/^-?\d+(\.\d+)?$/.test(value)) return Number(value);
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    return value.slice(1, -1);
  }
  return value;
}

export function estimateStay(prefixTokens, warm, tier, policy) {
  const multiplier = warm
    ? policy.planning.read_multiplier
    : policy.planning.write_multiplier;
  return prefixTokens * multiplier * policy.planning.bases[tier];
}

export function estimateSwitch(prefixTokens, tier, policy, writeMultiplier = policy.planning.write_multiplier) {
  return prefixTokens * writeMultiplier * policy.planning.bases[tier];
}

export function evaluate(session, policy) {
  const warm = cacheWarm(session, policy);
  const current = session.current;
  const suggestion = session.suggestion ?? current;
  const stay = estimateStay(session.prefixTokens, warm, current.tier, policy);
  const suggestedTier = policy.tier_order.includes(suggestion.tier)
    ? suggestion.tier
    : current.tier;
  const switchEstimate = estimateSwitch(session.prefixTokens, suggestedTier, policy);

  if (session.off) {
    return decision("tier_1", "default", "off", stay, switchEstimate, warm);
  }

  const floor = hasFloor(session.toolPaths, policy.floor_prefixes);
  let tier = suggestion.tier;
  let effort = suggestion.effort;
  let rule = "suggestion";
  let fromSuggestion = true;

  if (!policy.tier_order.includes(tier)) {
    tier = current.tier;
    effort = current.effort;
    rule = "allow-list";
    fromSuggestion = false;
  }

  if (floor) {
    tier = "tier_1";
    if (effortRank(effort, policy) < effortRank("default", policy)) effort = "default";
    rule = "floor";
    fromSuggestion = false;
  }

  const stepUp = session.testsFailed || session.sameRegionEditedTwice;
  const stepDown = session.lastTwoPassed && !floor && !warm;
  if (stepUp) {
    const next = notchUp(tier, effort, policy, !warm || floor);
    tier = next.tier;
    effort = next.effort;
    rule = "step-up";
    fromSuggestion = false;
  } else if (stepDown) {
    const next = notchDown(tier, effort, policy);
    tier = next.tier;
    effort = next.effort;
    rule = "step-down";
    fromSuggestion = false;
  }

  if (fromSuggestion && tier !== current.tier && estimateSwitch(session.prefixTokens, tier, policy) > stay) {
    tier = current.tier;
    effort = current.effort;
    rule = "no-switch-when-switch-costs-more";
  }

  if (session.wouldCrossCeiling && !warm && !floor) {
    const dropped = tierDown(tier, policy);
    if (dropped !== tier) {
      tier = dropped;
      rule = "ceiling";
    }
  }

  if (floor && (tier !== "tier_1" || effortRank(effort, policy) < effortRank("default", policy))) {
    tier = "tier_1";
    if (effortRank(effort, policy) < effortRank("default", policy)) effort = "default";
    rule = "floor";
  }

  return decision(tier, effort, rule, stay, switchEstimate, warm);
}

export function cacheWarm(session, policy) {
  if (session.freshContext) return false;
  if (session.compaction) return false;
  if (!session.prefixUnchanged) return false;
  if (session.lastTier !== session.current.tier) return false;
  if (session.idleMin > policy.cache_lifetime_min) return false;
  return true;
}

function hasFloor(paths, prefixes) {
  return (paths ?? []).some((path) => prefixes.some((prefix) => path.startsWith(prefix)));
}

function effortRank(effort, policy) {
  return policy.effort_order.indexOf(effort);
}

export function notchUp(tier, effort, policy, allowTierChange) {
  const efforts = policy.effort_order;
  const tiers = policy.tier_order;
  const effortIndex = efforts.indexOf(effort);
  if (effortIndex < efforts.length - 1) {
    return { tier, effort: efforts[effortIndex + 1] };
  }
  const tierIndex = tiers.indexOf(tier);
  if (allowTierChange && tierIndex < tiers.length - 1) {
    return { tier: tiers[tierIndex + 1], effort: efforts[0] };
  }
  return { tier, effort };
}

export function notchDown(tier, effort, policy) {
  const efforts = policy.effort_order;
  const tiers = policy.tier_order;
  const effortIndex = efforts.indexOf(effort);
  if (effortIndex > 0) return { tier, effort: efforts[effortIndex - 1] };
  const tierIndex = tiers.indexOf(tier);
  if (tierIndex > 0) return { tier: tiers[tierIndex - 1], effort: efforts[efforts.length - 1] };
  return { tier, effort };
}

function tierDown(tier, policy) {
  const tiers = policy.tier_order;
  const index = tiers.indexOf(tier);
  return index > 0 ? tiers[index - 1] : tier;
}

function decision(tier, effort, rule, stay, switchEstimate, warm) {
  return { tier, effort, rule, stay, switch: switchEstimate, cacheWarm: warm };
}

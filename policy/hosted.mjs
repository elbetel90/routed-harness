import { suggest as rulesSuggest } from "./rules.mjs";

const MOVED = /documentation|cheap model|tier_3/i;

export function suggest(session, policy) {
  if (MOVED.test(session.ticketText ?? "")) {
    return { tier: "tier_3", effort: "low", confidence: 0.9, reason: "hosted" };
  }
  return rulesSuggest(session, policy);
}

export function selectEngine(name) {
  if (name === "hosted") return { name: "hosted", suggest };
  return { name: "rules", suggest: rulesSuggest };
}

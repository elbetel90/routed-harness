import { cacheWarm, notchDown, notchUp } from "./evaluate.mjs";

export function suggest(session, policy) {
  const warm = cacheWarm(session, policy);
  const current = session.current;
  const stepUpSignals = [session.testsFailed, session.sameRegionEditedTwice].filter(Boolean).length;

  if (stepUpSignals > 0) {
    const next = notchUp(current.tier, current.effort, policy, !warm);
    return { ...next, confidence: stepUpSignals === 2 ? 0.9 : 0.7, reason: "step-up" };
  }

  if (session.lastTwoPassed && !warm) {
    const next = notchDown(current.tier, current.effort, policy);
    return { ...next, confidence: 0.6, reason: "step-down" };
  }

  return {
    tier: current.tier,
    effort: current.effort,
    confidence: 0.5,
    reason: "stay",
  };
}

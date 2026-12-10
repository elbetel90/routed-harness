export function subtaskSpec(text) {
  const spec = String(text ?? "").trim();
  if (!spec) throw new Error("empty spec");
  return spec;
}

export function subtaskArgs({ spec, extensionPath, provider, model }) {
  return [
    "--extension",
    extensionPath,
    "--provider",
    provider,
    "--model",
    model,
    "--no-tools",
    "--no-session",
    "--print",
    spec,
  ];
}

export function subtaskEnv(env) {
  const parent = env.ROUTE_TRIAL;
  return {
    ...env,
    ROUTE_SUBTASK: "1",
    ROUTE_TRIAL: parent ? `${parent}-sub` : "subtask",
  };
}

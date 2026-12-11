#!/usr/bin/env bash
# Run one Harbor configuration on SWE-rebench task ids from the current directory.
# Usage: scripts/harbor-run.sh <A|B|Best> [task-id ...]
# With no task ids, every numbered id in HELDOUT.md is used.
# OPENROUTER_API_KEY must already be set. JOB_NAME overrides jobs/<name>.
# After Harbor finishes, each trial is copied to traces/heldout and runs/heldout.

set -euo pipefail

usage() {
  echo "Usage: scripts/harbor-run.sh <A|B|Best> [task-id ...]" >&2
  echo "Run it from the repository root. With no task ids, the numbered ids in HELDOUT.md are used." >&2
  echo "OPENROUTER_API_KEY must already be set. JOB_NAME sets the directory under jobs/." >&2
}

publish_job() {
  python3 - "$@" << 'PY'
import json
import pathlib
import shutil
import sys

config_name, job_name, *wanted = sys.argv[1:]
job = pathlib.Path("jobs") / job_name
if not job.is_dir():
    print(f"jobs/{job_name} is missing, so nothing was copied.", file=sys.stderr)
    sys.exit(1)

wanted_set = set(wanted)
by_task = {}
for trial in sorted(p for p in job.iterdir() if p.is_dir()):
    result_path = trial / "result.json"
    if not result_path.is_file():
        continue
    data = json.loads(result_path.read_text())
    task_name = data.get("task_name")
    if task_name not in wanted_set:
        continue
    by_task.setdefault(task_name, []).append((trial, data))

def choose(entries):
    def rank(item):
        _trial, data = item
        verifier = data.get("verifier_result")
        rewards = verifier.get("rewards") if isinstance(verifier, dict) else None
        has_reward = isinstance(rewards, dict) and rewards.get("reward") is not None
        finished = data.get("finished_at") or ""
        return (has_reward, finished)
    return max(entries, key=rank)

missing = [task for task in wanted if task not in by_task]
planned = []
for task in wanted:
    if task not in by_task:
        continue
    trial, data = choose(by_task[task])
    slug = task.split("/", 1)[1] if task.startswith("swe-rebench/") else task
    trace = pathlib.Path("traces/heldout") / f"config-{config_name}" / f"{slug}.jsonl"
    run_dir = pathlib.Path("runs/heldout") / f"config-{config_name}" / slug
    blocked = [path for path in (trace, run_dir / "result.json") if path.exists()]
    if blocked:
        for path in blocked:
            print(f"{path} already exists.", file=sys.stderr)
        sys.exit(1)
    planned.append((task, trial, data, trace, run_dir))

for task, trial, data, trace, run_dir in planned:
    rewards = (data.get("verifier_result") or {}).get("rewards") or {}
    reward = rewards.get("reward") if isinstance(rewards, dict) else None
    info = data.get("exception_info")
    exception = info.get("exception_type") if isinstance(info, dict) else None
    source = f"jobs/{job_name}/{trial.name}/result.json"
    outcome = {
        "record": "outcome",
        "reward": reward,
        "exception": exception,
        "trial": trial.name,
        "source": source,
    }
    line = json.dumps(outcome, separators=(",", ":"))
    decisions = trial / "artifacts/opt/routed-harness/policy/decisions.jsonl"
    receipt = trial / "artifacts/opt/routed-harness/policy/receipt.txt"
    run_dir.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(trial / "result.json", run_dir / "result.json")
    if receipt.is_file():
        shutil.copyfile(receipt, run_dir / "receipt.txt")
    if decisions.is_file():
        body = decisions.read_bytes()
        if body and not body.endswith(b"\n"):
            body += b"\n"
        trace.parent.mkdir(parents=True, exist_ok=True)
        trace.write_bytes(body + (line + "\n").encode())
        print(f"trace {trace}")
    else:
        print(f"no decision log for {task}; runs/{run_dir.relative_to('runs')} has the Harbor result")
    print(f"run {run_dir}")

if missing:
    for task in missing:
        print(f"no result for {task} under jobs/{job_name}", file=sys.stderr)
    sys.exit(1)
PY
}

main() {
  if [[ $# -lt 1 ]]; then
    usage
    exit 2
  fi

  local config model name job_name
  local -a extra=() tasks=() includes=() args=()
  config=$(printf '%s' "$1" | tr '[:upper:]' '[:lower:]')
  shift

  case "$config" in
    a)
      model=openrouter/openai/gpt-6-luna
      name=a
      ;;
    b)
      model=openrouter/deepseek/deepseek-v4.1-flash-1017
      name=b
      ;;
    best)
      model=openrouter/openai/gpt-6-luna
      name=best
      extra=(--ae ROUTE_ENGINE=hosted --ae ROUTE_APPLY=1)
      ;;
    *)
      usage
      exit 2
      ;;
  esac

  if [[ ! -f HELDOUT.md || ! -f runners/routed_pi.py ]]; then
    echo "Run this from the repository root. The current directory is $(pwd)." >&2
    exit 1
  fi

  if [[ $# -eq 0 ]]; then
    mapfile -t tasks < <(grep -E '^[[:space:]]*[0-9]+\.' HELDOUT.md | grep -oE 'swe-rebench/[^`[:space:]]+')
  else
    tasks=("$@")
  fi

  if [[ ${#tasks[@]} -eq 0 ]]; then
    echo "No task ids." >&2
    exit 1
  fi

  local id slug
  for id in "${tasks[@]}"; do
    slug=${id#swe-rebench/}
    if [[ -e "traces/heldout/config-${name}/${slug}.jsonl" || -e "runs/heldout/config-${name}/${slug}/result.json" ]]; then
      echo "traces/heldout/config-${name}/${slug} or runs/heldout/config-${name}/${slug} already exists." >&2
      exit 1
    fi
  done

  job_name=${JOB_NAME:-config-$name}
  if [[ -e "jobs/$job_name" ]]; then
    echo "jobs/$job_name already exists. Set JOB_NAME to a new name." >&2
    exit 1
  fi

  if [[ -z "${OPENROUTER_API_KEY:-}" ]]; then
    echo "OPENROUTER_API_KEY is not set." >&2
    exit 1
  fi

  if ! command -v docker >/dev/null 2>&1; then
    echo "docker is not on PATH. Harbor's environment is Docker." >&2
    exit 1
  fi

  if ! timeout 20 docker info >/dev/null 2>&1; then
    echo "Docker is not responding. Start the engine, then rerun." >&2
    echo "Harbor builds and starts each task container. This script does not start Docker." >&2
    exit 1
  fi

  if ! command -v harbor >/dev/null 2>&1; then
    echo "harbor is not on PATH." >&2
    exit 1
  fi

  for id in "${tasks[@]}"; do
    includes+=(--include-task-name "$id")
  done

  echo "config $name"
  echo "model $model"
  echo "cwd $(pwd)"
  if [[ ${#extra[@]} -eq 0 ]]; then
    echo "ROUTE_APPLY unset"
  else
    echo "extra ${extra[*]}"
  fi
  echo "job jobs/$job_name"
  printf 'task %s\n' "${tasks[@]}"

  export LITELLM_LOCAL_MODEL_COST_MAP=True
  export PYTHONPATH="$(pwd)"

  args=(
    harbor run
    --job-name "$job_name"
    --agent runners.routed_pi:RoutedPi
    --ak version=1.8.0
    --model "$model"
    --dataset swe-rebench/swe-rebench-leaderboard@sha256:ebe7444e313a0d8db94fa541139826eaebe2b0abcd4900c6f73e750494910dca
    --n-concurrent 1
    --agent-setup-timeout-multiplier 5
    --environment-build-timeout-multiplier 2
    --artifact /opt/routed-harness/policy/decisions.jsonl
    --artifact /opt/routed-harness/policy/receipt.txt
    -o jobs
  )
  args+=("${includes[@]}")
  if [[ ${#extra[@]} -gt 0 ]]; then
    args+=("${extra[@]}")
  fi

  "${args[@]}"
  publish_job "$name" "$job_name" "${tasks[@]}"
}

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then
  main "$@"
fi

# Routed harness

A Pi plugin that chooses a model tier and an effort before each call. The policy is the permission. The engine only advises. Graded Harbor runs load the frozen tag `plugin-policy-best` (`8147f2b`).

Pi is `@earendil-works/pi-coding-agent` **1.8.0**. Harbor is **0.28.0**. The agent adapter is `runners.routed_pi:RoutedPi`.

## Install the plugin into Pi 1.8.0

```bash
npm install -g @earendil-works/pi-coding-agent@1.8.0
git archive plugin-policy-best policy | tar -x
pi --extension "$PWD/policy/extension.mjs"
```

`Dockerfile.pi` builds a local image with that same Pi version. The image is `node:24-bookworm-slim` with bash, git, ripgrep, and `@earendil-works/pi-coding-agent@1.8.0`. Its workdir is `/workspace` and its entrypoint is `pi`.

```bash
docker build -f Dockerfile.pi -t routed-pi:1.8.0 .
git archive plugin-policy-best policy | tar -x
docker run --rm -it -v "$PWD:/workspace" -w /workspace \
  -e OPENROUTER_API_KEY \
  routed-pi:1.8.0 \
  --extension /workspace/policy/extension.mjs
```

`git archive` reads the tag, not the working tree. The mount is what puts `policy/` in the container. `OPENROUTER_API_KEY` must already be in the environment for a model call.

Harbor's task containers are separate. In each trial, `runners/routed_pi.py` extracts `policy/` from `plugin-policy-best` and passes `--extension /opt/routed-harness/policy/extension.mjs`. Harbor's own setup installs `@earendil-works/pi-coding-agent@1.8.0` in the task container.

## Run a configuration through Harbor

Harbor's environment is Docker. The engine has to be running before the command below. `runners/routed_pi.py` does not start Docker. Harbor builds the task image and starts the container, then the runner uploads the tagged policy into that container. A SWE-rebench task takes 10 to 30 minutes and needs Docker with at least 4 GB of memory. Budget about 30 GB of disk.

`OPENROUTER_API_KEY` must already be in the environment. Run `scripts/harbor-run.sh` from the repository root. It is the one command for a configuration on a list of tasks. With no task ids it uses every numbered id in `HELDOUT.md`. Harbor writes the job under `jobs/`. When that job finishes, the script copies each trial to `traces/heldout/config-<name>/` and `runs/heldout/config-<name>/`. `JOB_NAME` chooses the directory under `jobs/`; the default is `config-a`, `config-b`, or `config-best`. The script stops if that job directory already exists, or if the trace or the run for that task and configuration already exists.

```bash
# A: pinned tier_1, advice only
./scripts/harbor-run.sh A swe-rebench/copier-org__copier-2646

# B: pinned tier_3, advice only
./scripts/harbor-run.sh B

# Best: rules plus the hosted substitute, and the choice is applied
./scripts/harbor-run.sh Best
```

A is `openrouter/openai/gpt-6-luna`. B is `openrouter/deepseek/deepseek-v4.1-flash-1017`. A and B leave `ROUTE_APPLY` unset, so the log records the advice and `setModel` is not called. Best starts on the same tier_1 model and passes `ROUTE_ENGINE=hosted` and `ROUTE_APPLY=1`. Jev is not called.

The script pins Pi `1.8.0`, one trial at a time, and dataset `swe-rebench/swe-rebench-leaderboard@sha256:ebe7444e313a0d8db94fa541139826eaebe2b0abcd4900c6f73e750494910dca`. A trace is the decision log plus one outcome line. A run directory holds `result.json` and `receipt.txt`.

`/route` prints the decision log. `/receipt` prints the end-of-task receipt. `/route-off` pins the next call to `tier_1` at default effort and stops consulting the engine.

## What is ours

`policy/`, `runners/routed_pi.py`, `scripts/harbor-run.sh`, and `Dockerfile.pi` are ours. `RoutedPi` subclasses Harbor's installed Pi agent (`harbor.agents.installed.pi.Pi`) and adds the tagged-policy upload. The rules engine, the hosted substitute, `evaluate`, the receipt, and `/subtask` are in `policy/`. We did not fork pi-jev-router. The hosted engine is a local substitute: a ticket that asks for documentation, a cheap model, or `tier_3` suggests `tier_3` at low effort, and every other ticket is delegated to the rules engine.

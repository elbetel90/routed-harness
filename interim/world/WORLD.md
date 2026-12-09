# Copperline agent platform

The file Sim Hours loads is `world.yaml` in this folder. Its id is `software/qabi-copperline-8b26`, domain `software`. The eleven original boxes stay built-in units. `usage-meter` is the published software component `software/usage-meter@1.0.0`, which is what makes this a software world. This page is the same architecture in prose. Sealed files under `scenarios/*/sealed.md` are the answer keys. They are not part of what an on-call engineer is handed at the start of an incident.

`decision-engine` is a `service`. The catalog has no `microservice` kind. The box returns advice only. `pi-runner` applies `POLICY.md` after that advice.

| Id | Kind | What a normal day is |
| --- | --- | --- |
| `harbor-console` | `ui_app` | Starts a Pi session on `copperline-monorepo` in a fresh container |
| `task-queue` | `queue` | One message per Harbor trial or interactive session |
| `pi-runner` | `worker` | Pi plus the plugin. `/route`, the receipt, and the off switch live here. Once an hour, `price-refresh` pulls one rate sample from `frontier-provider` |
| `decision-engine` | `service` | `rules` or `hosted`. Advice only. Swapping it does not change the policy |
| `policy-docs` | `knowledge_base` | `POLICY.md` 0.3.0 and the price card. The text is the correct rule |
| `frontier-provider` | `external_api` | Tier 1. Its prompt cache stays on this provider |
| `cheap-provider` | `external_api` | Tier 3, one fifth of the frontier base price. A switch cannot reuse the other cache |
| `usage-gateway` | `gateway` | Forwards the call and stores status and usage. It does not hold the prompt cache |
| `decision-log` | `audit_log` | One JSONL line per call |
| `trace-store` | `object_store` | The session file, including a `CompactionEntry` when Pi compacts |
| `finops-board` | `stats_board` | Spend, hit rate, switches, and the five-times alarm |
| `usage-meter` | `software/usage-meter@1.0.0` | Published software component. Reads cached-token usage and raises a budget alert |

Copperline is a payments company in Toronto. About 220 engineers merge to one GitHub organization. Coding agents run on most day-to-day code work. The internal standard harness is Pi (`@earendil-works/pi-coding-agent`), one pinned version, started only inside a Docker container by Harbor. Pi has no permission prompts. The container is the isolation boundary. Engineer laptops do not run Pi against production credentials.

The system under test is the Routed Harness plugin. It sits inside Pi. A decision engine suggests a model, a reasoning effort, and a confidence. A policy file decides. The engine's answer is advice.

## Who owns what

| Part | Owner | What a responder opens |
| --- | --- | --- |
| Pi version pin, Harbor agent adapter, task container image | Engineering Productivity | Harbor job page, image digest on the run |
| Routed Harness plugin, both engines, `/route`, the off switch | Agent Platform | plugin repo, decision JSONL |
| `POLICY.md` and the price card | Agent Platform writes it. The VP of Engineering approves a version change | the policy file in the repo, version header |
| Sensitive-path floor (`payments/`, `auth/`) | Security reviews the rule. Payments Engineering owns the code under those trees | policy floor section, the diff of files actually edited |
| Decision JSONL and Pi session files | Agent Platform | trace store, one object per Harbor trial |
| Logging gateway | Agent Platform | gateway access log. It forwards and records. It does not choose the model and it does not store the provider's prompt cache |
| Cost dashboard and the per-task ceiling alarm | FinOps | dashboard, alarm, the receipt at the end of a task |
| GitHub Actions CI, the repository test command | Engineering Productivity | the check on the pull request |
| Provider accounts, invoices, published price sheets | FinOps, with Agent Platform keeping the copy inside the policy price card | provider status page, invoice rate, price card |

There is no separate model-routing vendor. Routing decisions are made in-process by the plugin.

## How a task runs

1. An engineer, or a Harbor trial, starts Pi in a fresh container with the plugin loaded.
2. Before every model call, the active engine emits `{model, effort, confidence}`.
3. The policy applies allow-list, ceiling, floors, step-up, step-down, and no-switch. The decision JSONL line is written before the call.
4. Pi sends the request. The provider's usage line is appended to the same record after the call.
5. Tool calls edit the repo and run tests. GitHub Actions runs the same tests on the pull request.
6. At the end of the task the plugin prints a receipt: model mix, cost, cache hit rate, and an estimate of what configuration A (pinned frontier, default effort) would have cost. The estimate is labelled as an estimate.

`/route` prints the latest decisions in plain words. One command turns routing off and pins a single model for the rest of the session.

The plugin does not rewrite Pi's request prefix. `before_provider_request` is left alone except when a sub-task spec is being assembled. Sub-tasks are a fresh Pi context with a written spec, not the parent transcript.

## Model pool and the price card

Three tiers, two providers. Rates below are the **planning card** copied into `policy/POLICY.md`. They are the ratios in the Week 1 brief's worked example (cache read 0.05× base input, cache write 1.25× base input, cheapest tier at one fifth of the frontier input price). They are not a claim about an invoice we have already paid.

Token-equivalents are counted at the frontier base-input price, so tiers can be compared on one scale.

| Tier | Role | Base input, frontier = 1 | Cache read | Cache write |
| --- | --- | --- | --- | --- |
| `tier_1` | Frontier. Configuration A. Floor for `payments/` and `auth/` | 1.00 | 0.05 × tier base | 1.25 × tier base |
| `tier_2` | Mid | 0.40 | 0.05 × tier base | 1.25 × tier base |
| `tier_3` | Cheapest. Configuration B. The "haiku/mini" class in this pool | 0.20 | 0.05 × tier base | 1.25 × tier base |

`tier_1` and `tier_3` are different providers. A switch cannot reuse the other model's cache. Output tokens are billed on top of the input lines above and are not what these three incidents turn on.

Worked example the price card prints under the table, for a 60,000-token prefix that is still warm on `tier_1`:

- Stay on `tier_1`: `60000 × 0.05 = 3000` token-equivalents.
- Switch to `tier_3`, which must write a new cache: `60000 × 1.25 × 0.20 = 15000` token-equivalents.
- The switched call costs five times the stay call. It is cheaper only on later calls that keep the new cache warm, or when the cache was already cold.

The card stores a cache lifetime per provider. These incidents are not lifetime expiries: the sessions were calling continuously, inside any lifetime on the card. A prefix is warm only when three things are true together: the last call used this model, the idle gap is inside that model's lifetime, and the prefix bytes are unchanged. A Pi `CompactionEntry` changes the prefix. The card says to treat that as a cold cache.

## What the dashboards show

FinOps dashboard, one row per Harbor trial and one row per interactive session:

- spend in the last hour, split into cached input, uncached input, cache-write input, and output
- cache hit rate: cached tokens / input tokens
- model mix by tier
- switches per task
- wall clock and median model-call latency
- alarm: task spend over the policy ceiling, or a single call whose cost is more than five times the previous call on the same session

The trace store holds one JSONL file per session. Each line is one decision: engine input and output, the policy rule that fired, stay estimate, switch estimate, and, after the call, the provider usage. Pi session files (including `CompactionEntry` records) sit next to that JSONL. The logging gateway stores the HTTP status and the usage object the provider returned. It does not store a prompt cache.

GitHub Actions shows pass or fail of the repository tests. A red check from a failed assertion is a different panel from a provider timeout.

## The two engines

Both engines implement the same suggestion shape. The policy file does not change when the engine changes.

- `rules`: no model call. It reads session features: tests failing, the same file edited again, turns since the last passing test, prefix size, and whether the cache is warm.
- `hosted`: a hosted decision model. It may be Jev or a substitute. It sees the task text and the same session features. Its confidence is advice.

The policy runs after the engine. Floors are defined on paths the agent has actually edited or is about to edit, read from tool calls, not from sentences in the ticket.

## What this world simplifies

- The price card is the brief's example ratios, not a live invoice.
- Interactive engineer sessions and Harbor trials share the plugin and the dashboard. They do not share a container.
- The gateway records traffic. Provider prompt caches live at the provider, per model.
- Names in the scenarios are roles (on-call engineer, FinOps, Agent Platform), not a claim about real staff.

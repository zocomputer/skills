---
name: build-in-zo
description: >-
  Designs, diagrams, and builds applications, multi-agent systems, and
  automations in a Zo workspace through the Zo Cloud API using MCP, the
  TypeScript or Python SDK, HTTP, or the Zo CLI. Resolves the workspace and
  effective principal, surveys live limits and docs, writes clean private HTML
  architecture plans with exportable schematics to /workspace/_zo-plans/ in
  Knowledge, and verifies deployed workloads end to end. Use when a user wants
  to plan, explain, build, or change something in their Zo workspace. Does not
  cover developing Zo itself.
metadata:
  author: Zo
  category: Official
  display-name: Build in Zo
---

# Build in Zo

Design, present, and build the user's requested system in their Zo workspace.
Use their chosen client, fetch documentation from the running service, present
non-trivial architectures as legible HTML plan pages in Knowledge, and verify
the result as the identity that will use it. This skill needs no Zo source
checkout or internal operator tools.

## Establish the target and caller

Inspect the current connection before signing in again. Resolve:

- The API environment and origin.
- The workspace's ID and display name.
- The effective principal's type and ID in that workspace.
- The connection or CLI profile supplying that identity.

Use the user's stated target and existing session context to choose among
authorized workspaces and identities. If either remains ambiguous, ask one
focused question before changing workspace resources. A saved default is a
candidate, not evidence of the user's intent. State the resolved workspace
and principal once; do not ask for confirmation when the choice is already
clear.

Read [Access and remote docs](references/access-and-docs.md) for the applicable
client. A person can authorize a client to act as a different service account
in each workspace. The person who approved the login, the effective caller,
and the identity a deployed workload runs as are distinct. A workspace name,
URL slug, or successful resource read does not establish the caller's identity.

Keep the workspace explicit on requests. When changing clients, verify the
new connection's identity instead of assuming it shares another client's
login. Never switch to another workspace or a more powerful principal merely
to make a failed request succeed. Keep tokens out of chat, generated code,
committed files, and diagnostic output.

## Fetch current documentation

At the start of a build, read the topic-grouped documentation index
(`zo-docs:///index.md`) or search for the capabilities you need. Refresh the
relevant pages when the task changes or the API reports a different
documentation revision. The installed skill and SDK are not a current copy of
the service's capabilities.

Use the fastest docs path your client offers (details in
[Access and remote docs](references/access-and-docs.md)):

- **MCP client or native Zo Agent:** call `read_zo_docs(uri="zo-docs:///index.md")`
  for the full Guides + Patterns map in one call, `read_zo_docs(query="...")` to
  search across all guides, patterns, and exact action references, or
  `read_zo_docs(uri="zo-docs:///...")` to read a page. Clients that expose MCP
  resources can also call `resources/read` and `resources/list` directly.
- **Zo CLI:** run `zo docs index`, `zo docs search <query>`, or
  `zo docs read <uri-or-path>`.
- **HTTP / SDK / web fetch:** fetch `/docs/llms.txt` and `/docs/<page>.md`
  from `https://zo.computer` without sending a bearer token, or call
  `read_zo_docs` on the workspace's authenticated MCP endpoint when you need
  exact revision parity with a non-production API deployment.

Start with these entry points, then follow their current links:

| Page | Read it for |
| --- | --- |
| `zo-docs:///index.md` | Complete topic-grouped map of every Zo Cloud guide, pattern, and reference overview |
| `zo-docs:///guide.md` | Introduction, workspace surfaces, and quick jump-off links |
| `zo-docs:///guide/platform.md` | Resources, workspace ownership, and how the primitives fit together |
| `zo-docs:///guide/best-practices.md` | Production identity, scoping, idempotency, quotas, and cleanup defaults |
| `zo-docs:///patterns.md` | Patterns catalog: reusable systems and building blocks |
| `zo-docs:///patterns/background-queue.md` | Work that must continue without the user's client: execution, runtime access, progress, and recovery |

Read the relevant primitive guides and the closest pattern before choosing an
architecture. Follow links to authentication, permissions, actions and versions,
runs and results, and the chosen client's reference as needed. For exact calls,
read the action reference (via `read_zo_docs(query="zo.<action>")` or
`zo docs read zo.<action>`) and live schema. If a URI has moved, search with
`read_zo_docs(query=...)` or `zo docs search <query>` instead of guessing paths.

Record the documentation source and revision when available. The API serves
the bundle shipped with its deployment; the website may have a different
revision. If remote docs cannot be read, explain the access or network failure
and continue only work that does not depend on missing contracts. Do not
present remembered examples or local files as freshly fetched documentation.

## Choose the resources and execution model

Before committing to a design, inspect both the workspace's existing conventions
and its live constraints:

- **Workspace context:** Survey what already exists with `zo.kb.search`
  (hybrid search across Knowledge files, tasks, and named resources),
  `zo.kb.list` (browse Knowledge folders), `zo.workspace.list_resources`, and
  `zo.tag.list` so you reuse suitable assets safely, follow established
  naming/tagging conventions, and avoid clobbering active workloads.
- **Live platform boundaries:** Check effective quotas, billing balance and
  auto-recharge state, Knowledge storage and per-file limits, available machine
  shapes/runtimes, and model capabilities, input modalities, and pricing
  (`zo.quota.list`, `zo.billing.get_credit_balance`, `zo.kb.info`,
  `zo.machine.list_configurations`, `zo.model.list`). Surface hard constraints
  early—such as OS/licensing incompatibilities on Linux machines, payload/file
  caps, or missing model input modalities—and propose a hybrid split-plane or
  telemetry-plus-human-checkpoint loop when the workload requires one.

Translate the requested outcome into the **smallest topology that fits** its
durability, concurrency, and isolation needs. Keep simple asks simple; for
multi-stage, parallel, or long-running systems, read
[Architecture and delegation patterns](references/architecture-patterns.md) and
apply these opinionated defaults:

- **Separate control, execution, and state:** Give human-steered multi-stage
  systems one dedicated front-door orchestrator Agent for intake, monitoring,
  and promotion, while keeping loops, polling, retries, and fan-out in
  deterministic Workflows, Functions, and Schedules. Keep durable operational
  state, queues, leases, and protected invariants in Postgres; keep versioned
  artifacts, specs, and skills in Knowledge.
- **Earn every Agent and isolate boundaries:** Prefer deterministic code over
  prompts whenever rules are fixed, and prefer direct `zo.model` calls over a
  separate Agent for single-shot extraction, classification, or distillation.
  Create a distinct Agent when a role needs its own permission boundary, fresh
  context, or multi-turn reasoning. Isolate quality review in a separate
  fresh-session Agent with read-only grants. Never execute arbitrary
  agent-authored code inside the same principal that holds `protected` data or
  sensitive credentials.
- **Run heavy compute cleanly:** Bake large static toolchains or asset
  libraries into Machine Images rather than re-downloading them per run, set
  idle auto-stop and max-run bounds, and drive long machine jobs asynchronously
  via scoped leases and correlated Workflow `wait` events rather than blocking
  a short `exec` call or an awake Agent session.
- **Design human handoffs and circuit breakers upfront:** Bound iterative or
  unattended loops with tranche pauses, task/Website review surfaces when
  outputs are subjective, tag-scoped cumulative spend caps (critical when
  `auto_recharge` is enabled), balance floors, and subscriptions to billing and
  failure events that pause schedules automatically without LLM calls.

Use these distinctions to choose which current guides to read:

| Need | Starting point |
| --- | --- |
| Model reasoning and continuing conversations | Agents, sessions, instructions, and tools |
| Code invoked on demand | Functions and their deployment and run lifecycle |
| Processes, packages, GPUs, or a persistent filesystem | Managed machines, GPU machines, snapshots, and connected computers |
| Shared files, workspace search, or structured application data | Knowledge, workspace search, or Postgres databases |
| External accounts, MCP servers, web search, or cloud browsers | Connections, web search/fetch, browsers, and saved browser logins |
| Direct text, decision, image, audio, video, or embedding models | Call a model |
| Timed work, reactions, or coordinated steps | Schedules, events, subscriptions, and workflows |
| Work handoffs and review queues | Tasks and event subscriptions |
| A hosted application or inspection console | Websites and the supported route targets |
| Debugging, traces, spend, and custom logs | Logs and traces, custom logs, and billing and usage |

These are starting points; discover additional primitives and patterns in
the fetched indexes. A walkthrough may supply a complete runnable sequence;
a composition guide may only explain the design and link to setup procedures.
Check which kind you are following and fill in the required setup.

Separate the caller building the system from the principals that run it.
Read the current runtime access rules and grant each workload the resources
its job requires. Do not embed the builder's personal token in deployed code.
For unattended work, establish durable execution, token renewal or runtime
credentials, progress storage, retry behavior, and a stopping condition.

## Present the plan in Knowledge

For any **multi-resource system** (two or more interacting primitives, recurring
automations, or whenever the user asks to design, plan, or explain a system in
Zo), write a self-contained, private HTML architecture sheet to Knowledge at:

```text
/workspace/_zo-plans/<slug>.html
```

(Pass `create_parent_folders: true` on `zo.file.create`; skip plan pages for
trivial one-off actions unless requested. Do **not** register a `zo.website` by
default. On revisions, update the same file in place via `zo.file.update` with
`expected_revision` so its `app_url` stays stable.)

Read [System plan pages in Knowledge](references/plan-page-guide.md) and reuse
the bundled template ([references/plan-template.html](references/plan-template.html))
and zero-dependency renderer ([scripts/render-plan.mjs](scripts/render-plan.mjs))
so every workspace gets a consistent, legible design:

- **Two layers on one page:** A calm, single-column plain-English narrative
  readable in 3–5 minutes (why this shape, traps avoided, semantic diagrams,
  ground rules, resource summary, and rollout slices) followed by an expandable
  full executable build specification (`#build-spec`) rendered directly in
  static HTML.
- **Deterministic semantic diagrams:** Use the six strict node kinds (`actor`,
  `step`, `agent`, `choice`, `store`, `system`) so ordinary code and AI
  judgment separate visually at a glance. When Node 18+ or Bun is available,
  run `node scripts/render-plan.mjs <spec.json> --json-payload <payload.json> --strict`
  to lay out orthogonal edges, spread shared ports, and catch crossings or
  label overlaps before uploading. Without a local shell, fill
  `references/plan-template.html` directly using the grid rules in
  `references/plan-page-guide.md`.
- **Clean inline preview + full exportability:** Knowledge's HTML preview
  sandbox renders all typography, crisp neutral paper styling, inline SVGs,
  jump links, and the expandable build spec while stripping `<script>` and
  `<button>`. The exact same file automatically unlocks **Light / Dark**
  switching, node **hover-trace**, **Expand** zoom lightbox, **2× PNG / Copy
  PNG / SVG** diagram exports, and one-click **Copy prompt** when downloaded
  and opened in a browser (or if the user later opts to mount `_zo-plans/` on
  an authenticated `zo.site` Website).
- **Pause before costly builds when appropriate:** For exploratory or
  plan-first asks, save the page with `status: "Proposed"`, share the returned
  `app_url` and key defaults, and wait for the user's go-ahead or tweaks before
  provisioning billable or unattended resources. If the user asked you to build
  immediately and scope is clear, proceed after saving the plan (or update it
  to `status: "Live"` once verified).

## Check the live contract, then build

Read the selected caller's scoped catalog and the resources the task depends
on. MCP exposes tools; HTTP exposes `/catalog`; the CLI provides
`zo actions list` and `zo actions describe`. SDK types describe their generated
catalog, not the caller's current access. Check publication, implementation
availability, resource setup, and permission separately. A listed action can
still be conditional or unavailable at invocation time.

Use the live schemas for action names, versions, inputs, query options, and
results. Keep transport workspace selection separate from an action's own
`input.workspace_id`; when both are required, they must agree. Carry returned
resource IDs into later calls. Refresh discovery after access or catalog
changes instead of inventing missing actions or fields.

Implement the user's authorized scope and preserve their client choice. When a
system spans multiple resources or the workspace organizes projects by tag,
assign one consistent project tag across created resources (including the
`/workspace/_zo-plans/<slug>.html` file). Explain material resource costs
(especially high-iteration model loops and persistent storage), publication,
and external effects when they affect a decision; seek clarification only for
choices or actions the request does not settle. A skill supplies no additional
permission. If access is refused, identify the missing grant, setup, or
required approval and follow the documented path.

## Verify the user's outcome

Read back changes and exercise the smallest complete flow with the intended
runtime principal. Follow accepted operations and runs to their terminal
state and inspect their output. An HTTP 200, MCP result, build, or deployment
receipt alone may not mean the work finished.

Use the action's documented retry and idempotency behavior. After a timeout,
inspect the operation or resulting resource before retrying a write that
might already have succeeded. Include a request or run ID when reporting a
failure, without credentials or private payloads.

When a plan page exists in `/workspace/_zo-plans/<slug>.html`, update it in
place (`zo.file.update` with `expected_revision`) to `status: "Live"` if
implementation changed any resource names, triggers, models, or limits so it
stays accurate.

Remove temporary resources created for verification, retaining the system
the user asked for. Report what works, the workspace and runtime identity,
the plan page's returned `app_url` (when written), the resource IDs or links
needed to use it, and any remaining setup or unverified behavior. For ongoing
work, include how to inspect, stop, and remove it and which resources continue
to incur charges.

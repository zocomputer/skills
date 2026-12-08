# System plan pages in Knowledge

Write a clean, private HTML architecture sheet in Knowledge whenever a request
involves designing, proposing, or building a multi-resource system (two or more
interacting primitives such as Agents, Workflows, Functions, Postgres, Machines,
or Schedules), or whenever the user asks to plan or explain how a system works
in Zo. Skip plan pages for trivial one-off operations (reading a file, toggling
a schedule, applying a tag) unless requested.

Every page lives in a single self-contained HTML file with no external fonts,
CDNs, or Website registration required.

## Stable location and lifecycle

| Scope | Path | When to use |
| --- | --- | --- |
| **Workspace-private (default)** | `/workspace/_zo-plans/<slug>.html` | Shared with workspace members; avoids colliding with project folders |
| **Optional catalog** | `/workspace/_zo-plans/index.html` | Helpful once a workspace has two or more plan pages |
| **Personal-only draft** | `<private-home>/_zo-plans/<slug>.html` (read caller's `/private/users/...` root via `zo.kb.list`, then pass absolute `parent_path` with `create_parent_folders: true`; do not combine `parent_home` with `parent_path`) | Only when a human caller explicitly asks to hide a draft from other workspace members |

Rules:

- **One stable filename per system.** Use lowercase kebab-case (`<slug>.html`,
  matching the project tag when one exists). On revisions, read the current
  `revision` with `zo.file.get_metadata` and call `zo.file.update` with
  `expected_revision` so the Knowledge URL (`app_url`) and version history stay
  intact. Never stamp duplicate `-v2` or dated copies.
- **Keep plans as static files by default.** Do **not** register or publish a
  `zo.website` automatically.
- **Two lifecycle states:**
  - **`Proposed`** before building an exploratory, open-ended, or costly
    system: publish the plan, share its `app_url` and key defaults in chat, and
    let the user edit or reply to proceed before provisioning unattended or
    billable infrastructure.
  - **`Live`** after building and verifying: update the exact same
    `/workspace/_zo-plans/<slug>.html` file in place with final resource names,
    schedules, URLs, and observed verification notes.
- **Never include secrets, API keys, tokens, credentials, or raw customer PII**
  in any plan page or build prompt.

## Preview behavior vs. interactive exports

Knowledge renders `.html` files inside a strict sandbox (`default-src 'none'`;
strips `<script>`, `<button>`, and `<link>` tags while keeping inline `<style>`,
inline `<svg>`, `<details>`/`<summary>`, `#fragment` links, and `data:` images).

`references/plan-template.html` is designed so **one file works cleanly in both
places**:

- **Inline in Knowledge preview (zero JS):** Full typography, subtle neutral
  paper hero and prompt cards, recessed dot-grid SVG diagrams, shape legend,
  jump-link navigation, tables, callouts, and the complete build specification
  inside an expandable `<details><pre id="prompt-preview-code">` block. Because
  JS-only controls are mounted from empty slot spans (not static `<button>` tags
  whose label text DOMPurify would leave behind), zero dead or stray button text
  appears inline.
- **Downloaded and opened locally, or served via an optional private Website
  (JS active):** Automatically enables the **Light / Dark** toggle, node
  **hover-trace** highlighting, one-click **Copy prompt for agent**, and a hover
  toolbar on every figure with **Expand** (zoom lightbox), **PNG** (2× Retina
  download), **Copy** (2× PNG to clipboard), and **SVG** (standalone `.svg`
  download).

Only if the user explicitly asks for interactive exports directly on a web URL
without downloading the HTML file, offer to mount `/workspace/_zo-plans` behind
a single **authenticated** Zo Website route (`access: "authenticated"`). Never
set `access: "public"` unless the user explicitly asks to share publicly and
confirms no private workspace details appear on the page.

## Two-layer writing structure

Every plan delivers two distinct layers in a calm, single-column layout (no
sticky headers, no side-by-side label rails):

### 1. Visible narrative (readable in 3–5 minutes)

Write directly in plain language. Separate how the workspace works today
(present tense) from what the plan will build (future tense).

- **Hero paper sheet:** Status badge (`Proposed`, `In progress`, `Live`),
  concise domain eyebrow, clear title, 1–2 sentence lead paragraph, and a
  4-cell spec strip (`dl.facts`, ~8–16 words per cell covering workspace/tag,
  triggers/cadence, durable stores, and guardrails).
- **01 · The big picture:** One short framing paragraph plus full-width
  **`FIG 01`** (with shape legend enabled) showing the end-to-end flow.
- **02 · Why this shape (and traps avoided):** State the core intuition, then
  list the 2–3 structural failure modes a naive "agents chatting in a loop"
  setup would hit (e.g., polling agents burning credits, untrusted code touching
  protected vaults, lockstep waves stalling on slow jobs).
- **03..N · Focused walkthroughs & boundaries:** Add **1–2 focused subsystem
  diagrams (`FIG 02`, `FIG 03`)** wherever a visual makes a boundary, review
  loop, permission wall, or failure brake immediately click. Use balanced
  2- or 3-column `.cards-grid`, `.flow-steps`, and concise `.table-wrap`
  resource inventories (translate mechanism into meaning: *Locked answer key*
  rather than *IAM-protected holdout partition*, *Ordinary code* rather than
  *Deterministic ETL*).
- **Ground rules / invariants:** A short numbered `.rules-list` stating the 3–6
  rules enforced in deterministic code or IAM policies rather than prompt
  wishes.
- **Rollout & open questions:** Put genuine unresolved user choices in a
  `.callout.warn` near the top or before the build spec, and outline small
  vertical verification slices (prove real data on a small sample -> verify IAM
  denial -> smoke-test stop brakes -> live run).
- **No meta-commentary:** Do not explain the page's visual styling or template
  mechanics inside the narrative.

### 2. Executable build specification (`#build-spec`)

Include the complete formal spec inside `buildSpec.prompt` (rendered directly
inside `<pre class="prompt-code" id="prompt-preview-code">` so it stays legible
even when JavaScript is disabled). Cover:

1. **Step 0 — Confirm defaults:** Target workspace ID/name, data sources,
   cadence, 2-tier model split verified against `zo.model.list`, and
   auto-recharge-safe spend/failure brakes (`credit_exhausted`, balance floor,
   cumulative spend cap via `zo.billing` scoped to the shared project tag, and
   consecutive failure streak).
2. **Resource inventory & permissions:** Shared project tag, runnable Postgres
   DDL (only when structured state/queues are earned), Knowledge folder layout,
   `protected` vaults, exact IAM grants, Connections, narrow runtime Service
   Account, Functions, Custom Events, Workflows, Schedules, Machines/Images,
   Agents (`output_schema`, `context_files`/`skill_files`, read-only review
   grants), and optional Website/Task surfaces.
3. **Domain invariants:** The non-negotiable rules enforced in code.
4. **Vertical-slice rollout & verification checklist:** Smallest real test per
   slice, including an explicit permission-denial check for restricted agents,
   simulated brake check, and teardown instructions.

## Semantic diagram rules

Use the six node kinds strictly so readers can tell ordinary code from AI
judgment at a glance:

| `kind` | Shape | Use only for |
| --- | --- | --- |
| `actor` | Neutral grey pill | People, external services, webhooks, schedules, or terminal halt states |
| `step` | Clean rounded card | Deterministic code: Functions, Workflows, Machines, fixed parsers |
| `agent` | International Orange border + left bar | **Only** where an AI model reasons, judges, writes, or triages |
| `choice` | Chamfered hexagon | Fixed yes/no checks, spend gates, deterministic routing branches |
| `store` | Dark top cap card | Durable state: Postgres databases, Knowledge folders, locked vaults, Tasks |
| `system` | Accent left bar | Named external platform or sibling workspace subsystem |

Layout discipline:

- **5–12 nodes**, **3–6 columns × 1–3 rows** per figure. Split dense systems
  into `FIG 01` (end-to-end) plus `FIG 02`/`FIG 03` (subsystem zoom).
- Put the primary happy path **left to right** across a middle row (`row: 1`,
  or `row: 0` for a 1–2 row diagram).
- Drop triggers or external inputs in from above (`row: 0`).
- Drop read-only stores, fallbacks, failure halts, or human escalations cleanly
  below using `"style": "dashed"` (or `"dashed": true`).
- **Keep labels short:** `title` ≤ 18 chars (≤ 23 with `"wide": true`; use `\n`
  for a 2-line title only when `sub` is omitted), `sub` ≤ 22 chars, edge
  `label` 1–3 words.
- **Zero crossing edges and zero overlapping labels.** Use `"elbow"` (`"auto"`,
  `"hv"`, `"vh"`, `"fork"`, `"over"`, `"under"`), `"labelSide"` (`"auto"`,
  `"top"`, `"bottom"`, `"left"`, `"right"`), or swap row/column assignments
  until `--strict` reports zero warnings.
- Choose one subtle subsystem `tone`: `slate` (default/shared infra), `cobalt`
  (data/analytics/research), `teal` (customers/support/ops), `indigo`
  (governance/reasoning), or `orange` (shipping/builds). AI agent nodes always
  use crisp International Orange (`#ff4f00` light / `#ff6924` dark).
- **One figure, one claim.** Every `<figure>` gets a one-sentence plain-English
  `caption` stating the operational takeaway.

## Rendering with `scripts/render-plan.mjs` (preferred)

When Node 18+ or Bun is available, author a compact JSON spec and run the
bundled zero-dependency renderer:

```sh
node <skill-dir>/scripts/render-plan.mjs /tmp/plan-spec.json \
  -o /tmp/plan.html \
  --json-payload /tmp/plan-create.json \
  --strict
```

Fix any `[warn]` layout messages reported by `--strict` before uploading.

### Minimal `spec.json` schema

```json
{
  "slug": "release-digest",
  "title": "Weekly Release Digest",
  "status": "Proposed",
  "tone": "cobalt",
  "eyebrow": "Automation plan",
  "workspaceName": "acme",
  "tag": "release-digest",
  "updated": "2026-12-07",
  "lede": "Collects merged changes every Friday, separates deterministic filtering from AI synthesis, and posts one reviewed digest task.",
  "facts": [
    { "label": "Workspace", "value": "`acme` · tag `release-digest`" },
    { "label": "Trigger", "value": "Fridays 16:00 UTC + manual run" },
    { "label": "State", "value": "Postgres run log + Knowledge drafts" },
    { "label": "Guardrails", "value": "Read-only critic · $5/mo cap · 3-fail halt" }
  ],
  "sections": [
    {
      "id": "overview",
      "title": "The big picture",
      "lede": "Ordinary code pulls and filters changes; two narrow agents write and verify the summary.",
      "blocks": [
        {
          "type": "figure",
          "title": "End-to-end weekly digest flow",
          "caption": "Scheduled code fetches and deduplicates commits before any model runs, and a read-only critic gates publishing.",
          "showLegend": true,
          "wide": false,
          "zones": [
            { "title": "Protected review", "colStart": 2, "colEnd": 3, "rowStart": 1, "rowEnd": 1 }
          ],
          "nodes": [
            { "id": "sched", "kind": "actor", "title": "Friday schedule", "sub": "16:00 UTC", "col": 0, "row": 0 },
            { "id": "fetch", "kind": "step", "title": "Fetch & filter", "sub": "Function", "col": 0, "row": 1 },
            { "id": "draft", "kind": "agent", "title": "Digest Writer", "sub": "fast model", "col": 1, "row": 1 },
            { "id": "critic", "kind": "agent", "title": "Fact Checker", "sub": "read-only critic", "col": 2, "row": 1 },
            { "id": "gate", "kind": "choice", "title": "Verified?", "sub": "citations match", "col": 3, "row": 1 },
            { "id": "store", "kind": "store", "title": "Digest archive", "sub": "Knowledge folder", "col": 4, "row": 1 },
            { "id": "review", "kind": "actor", "title": "Human task", "sub": "flag mismatch", "col": 3, "row": 2 }
          ],
          "edges": [
            { "from": "sched", "to": "fetch", "label": "triggers" },
            { "from": "fetch", "to": "draft", "label": "clean diff" },
            { "from": "draft", "to": "critic", "label": "draft" },
            { "from": "critic", "to": "gate", "label": "verdict" },
            { "from": "gate", "to": "store", "label": "pass" },
            { "from": "gate", "to": "review", "label": "fail", "style": "dashed" }
          ]
        }
      ]
    }
  ],
  "buildSpec": {
    "highlights": [
      "Concrete Step 0 defaults ready to confirm",
      "Least-privilege Service Account and read-only critic grant",
      "Tag-scoped billing cap safe with auto-recharge",
      "3-slice rollout and verification checklist"
    ],
    "prompt": "Build the Weekly Release Digest system..."
  }
}
```

Supported block `type` values inside `sections[].blocks`:

- `prose` — `{ heading?, paragraphs?: string[], bullets?: string[], ordered?: string[] }`
- `figure` — `{ fig?, title, caption, ariaLabel?, showLegend?, wide?, zones?, nodes, edges }`
- `cards` — `{ cols?: 2 | 3, items: [{ tag?, tagTone?: "agent"|"accent", title, body: string|string[], warm?: boolean }] }`
- `flow` — `{ steps: [{ label?, title, body }] }`
- `rules` — `{ items: [{ title, body }] }`
- `callout` — `{ variant?: "info"|"warn", title?, body?, bullets?: string[] }`
- `table` — `{ headers: string[], rows: string[][] }`
- `code` — `{ language?, content }`
- `html` — `{ content }` (raw HTML escape hatch; never put `<script>` or untrusted input here)

Plain text fields support lightweight inline formatting: `` `code` ``,
`**bold**`, `*italic*`, and `[label](https://...|#...|./...)`.

Other renderer modes:

- **Update payload for an existing plan:**
  ```sh
  node <skill-dir>/scripts/render-plan.mjs /tmp/plan-spec.json \
    --json-payload /tmp/plan-update.json \
    --file-id kb_fil_<id> \
    --expected-revision <rev> \
    --strict
  ```
- **Single SVG or `<figure>` snippet:**
  `node <skill-dir>/scripts/render-plan.mjs --diagram /tmp/fig.json -o /tmp/fig.svg [--figure] [--strict]`
- **Optional `/workspace/_zo-plans/index.html` catalog:**
  `node <skill-dir>/scripts/render-plan.mjs --index /tmp/plans.json --json-payload /tmp/index.json`
  where `plans.json` holds `{ "workspaceName": "...", "plans": [{ "slug", "title", "status", "tone", "summary", "figures", "updated", "appUrl" }] }`.

## Without a local shell (native Zo Agent / MCP-only)

If your client cannot execute local Node/Bun scripts:

1. Read `references/plan-template.html` and substitute every `{{PLACEHOLDER}}`.
   Keep the `<style>` and progressive-enhancement `<script>` verbatim so styling
   and exports stay consistent across workspaces.
2. Put the HTML-escaped build prompt directly inside
   `<pre class="prompt-code" id="prompt-preview-code">...</pre>` inside
   `<details class="prompt-preview">` so it displays in Knowledge preview with
   JavaScript disabled.
3. Draw each inline `<svg>` on the same `16px` grid (`cardW = 144`, `cardH = 64`,
   `colGap = 80`, `rowGap = 52`, `padX = 32`, `padY = 32`), using classes
   `.dg-node.dg-{actor,step,agent,choice,store,system}`, `.dg-shape`,
   `.dg-agent-bar`, `.dg-sys-bar`, `.dg-store-cap`, `.dg-edge` (`.dashed`),
   explicit triangle `<polygon class="dg-head">` arrowheads (avoiding `<marker>`
   ID collisions), and `.dg-label` (`.start` / `.end`). Attach `data-node-id`
   to node `<g>` elements and `data-from` / `data-to` to edges, arrowheads, and
   labels so hover-trace highlighting works when downloaded or hosted.

## Save, tag, and verify in Knowledge

1. Check if the plan already exists:
   ```sh
   zo file get-metadata --workspace <workspace-id> \
     --input '{"path":"/workspace/_zo-plans/<slug>.html"}' --json
   ```
   (Via MCP or SDK, call `zo.file.get_metadata`.)
2. Check file size against `zo.kb.info` inline limits (staying well under the
   inline limit is easy — typical plan pages are 30–80 KB). Write with
   `zo.file.create` (with `create_parent_folders: true` and
   `media_type: "text/html"`) for a new file, or `zo.file.update` (`file_id`,
   `expected_revision`, `media_type: "text/html"`) when revising:
   ```sh
   zo file create --workspace <workspace-id> --version 1 --input-file /tmp/plan-create.json --json
   ```
3. Assign the shared project tag (when one applies) via `zo.tag.assign` with
   `target: { "kind": "file", "id": "<file_id>" }`.
4. Call `zo.file.read` (or `zo file read`) on the created/updated `file_id` to
   read its canonical `app_url` (note `zo.file.get_metadata` returns `id` and
   `revision`, while `zo.file.read` returns `app_url`). Remove temporary
   JSON/HTML files created under `/tmp`.
5. In your reply, return:
   - The returned `app_url` (never guess the hostname) and Knowledge path
     (`/workspace/_zo-plans/<slug>.html`).
   - 3–4 short bullets summarizing the design, rendered diagrams (`FIG 01`–`FIG N`),
     key defaults/guardrails, and any open questions.
   - A one-line note that downloading the HTML file (or optionally serving
     `_zo-plans/` on a private authenticated `zo.site` Website) enables zoom,
     2× PNG/SVG diagram export, and one-click prompt copy.

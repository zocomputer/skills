# Access and remote docs

Use the section matching the existing client. These bootstrap instructions
let you identify the caller and fetch current guides without a source
checkout. Read the fetched authentication and client guides for the task's
full setup.

## Identify the workspace and principal

The production API base is `https://api.zo.computer/zo-system-api/v1`.
Preserve another environment only when the user or existing connection
explicitly selects it. Send a credential only to its intended API origin;
do not forward it to documentation websites or across redirects.

### Zo CLI

The public CLI is `zo`, from `@zocomputer/cli`. Inspect an existing sign-in
without printing its tokens:

```sh
zo auth status --json
zo context list --json
```

For a named profile, pass `--profile <profile>` to both. After resolving the
target, run:

```sh
zo auth status --profile <profile> --workspace <workspace-id> --json
```

Check `environment`, `selected_workspace.workspace_id`, and
`selected_workspace.subject` (type and ID). `approving_subject` identifies
the person who approved the login, who may differ from the effective subject.

Pass the chosen `--profile` and `--workspace` on subsequent commands. Workspace
selection otherwise falls back to `ZO_WORKSPACE_ID`, then the profile's saved
default. Prefer per-command selection over changing shared defaults with
`zo context use`. An environment token override,
`ZO_CLOUD_ACCESS_TOKEN`, can also change which credential the CLI uses;
status must reflect the credential actually used for this task.

If no suitable sign-in exists, use the client's normal sign-in flow. For a
CLI setup, install it if needed with `npm install --global @zocomputer/cli@latest`,
then run `zo login --profile <profile>`. Let the user approve the displayed
code, workspace, and identity in their browser. Use a new profile when a different
sign-in should be kept alongside an existing one. Do not replace an existing
login or choose an owner identity merely to avoid an access refusal.

To make authenticated HTTP requests from a CLI sign-in, capture
`zo auth token --profile <profile> --workspace <workspace-id>` directly into
the requesting process or a private shell variable, without printing it or
enabling shell tracing. Obtain a fresh token when it expires. Do not read or
copy the CLI's credential files.

### HTTP, TypeScript SDK, and Python SDK

With the Zo Cloud API bearer used by this client, request:

```http
GET /zo-system-api/v1/session
Authorization: Bearer <zo-cloud-access-token>
```

Use the client's API origin. Send no workspace header or query parameters
on this request. The response's `workspaces` array gives each authorized
`workspace_id`, `name`, and effective `subject` (type and ID). It also gives
`credential_kind`, `approving_subject`, and expiry information. Do not cache
it; access can change. A workspace-bound bearer returns one workspace and
may have no approving human.

Select the resolved workspace using `Zo-Workspace-Id` for HTTP invocation,
`workspace_id` for catalog queries, `workspaceId` in the TypeScript SDK's
`createClient` configuration, or `workspace_id` in the Python SDK's
`create_client` / `create_async_client` (`zo_cloud`). An action's input does
not replace transport selection. Both SDKs can also reuse a local `zo login`
session (see `zo-docs:///guide/typescript-sdk.md` and
`zo-docs:///guide/python-sdk.md`). Host API keys and provider credentials such
as a Slack token are not Zo Cloud API credentials.

### MCP

Read the existing server's initialization instructions and connection
metadata. A connection with `workspace_id` in its URL or `Zo-Workspace-Id`
header is bound to that workspace. Do not add a top-level `workspace_id` to
tool arguments on a bound connection. On a multi-workspace connection, each
tool call supplies a top-level `workspace_id` alongside `input` and `options`.
Follow the exposed tool schema in either case; an action may also require
the same ID inside `input`.

Initialization can identify authorized workspaces without revealing their
effective principals. Use trusted identity metadata from this connection or
`GET /session` with its bearer when the client provides an authorized way to
make that request. A separately signed-in CLI does not prove the MCP caller's
identity. If the client hides it, ask the user which identity they authorized
for this workspace in that connection, and distinguish that answer from a
server-verified identity. Do not extract tokens from client storage.

For a new connection, the production Streamable HTTP URL is
`https://api.zo.computer/zo-system-api/v1/mcp?catalog=scoped`. Browser OAuth
requires a supported, registered client; do not invent a client ID or assume
dynamic client registration. Use the client's supported Zo sign-in or the
CLI path above, then fetch `zo-docs:///guide/install.md` for current setup.

## Read docs through the existing client

### MCP client or native Zo Agent

Both the Zo Cloud remote MCP server and native Zo Agents expose the built-in
`read_zo_docs` tool (read-only, no workspace grant required):

- `read_zo_docs(uri="zo-docs:///index.md")` returns the topic-grouped map of
  every guide, pattern, and reference overview in one call.
- `read_zo_docs(query="...")` searches across all guides, patterns, and exact
  API action references (optional `limit`, 1–30).
- `read_zo_docs(uri="zo-docs:///guide/agents.md")` reads any page as Markdown.
- `read_zo_docs()` with no arguments lists 50 pages at a time with `nextCursor`
  (pass back as `cursor`).

If the MCP client also exposes MCP resources, `resources/list` and
`resources/read` serve the exact same `zo-docs:///…` collection (starting at
`zo-docs:///index.md`, `zo-docs:///guide.md`, and `zo-docs:///patterns.md`).
A `zo-docs:///…` URI is a Zo documentation identifier, not an HTTP URL.

### Zo CLI

When `zo` is installed, read and search docs directly from the shell:

```sh
zo docs index
zo docs search "gpu machines"
zo docs read guide/agents.md
zo docs read zo.kb.search
zo docs list
```

When signed in with a workspace selected, `zo docs` queries the workspace's
authenticated Zo Cloud API deployment (`read_zo_docs`) for exact revision
parity. When signed out, it falls back to public Markdown exports on
`https://zo.computer/docs` without sending credentials.

### Public website Markdown exports

Any HTTP or web-fetch client can read Zo Cloud docs directly without
authentication:

- Full index (guides, patterns, and all reference pages): `https://zo.computer/docs/llms.txt`
- Individual pages as plain Markdown: `https://zo.computer/docs/<page>.md` (for example, `https://zo.computer/docs/guide/agents.md` or `https://zo.computer/docs/patterns/background-queue.md`)
- Full corpus (only when the entire collection is needed): `https://zo.computer/docs/llms-full.txt`

Do not send a Zo Cloud API bearer token to the website. Check that the response
is Markdown or plain text rather than an HTML page. Website and API deployments
can differ slightly during a rollout; use the authenticated API docs below when
exact revision parity matters (for example, on staging or immediately after a
deploy).

## Read docs from the authenticated API over raw HTTP

When you need the exact documentation bundle served by a specific API origin
without an MCP client or the `zo` CLI, call `read_zo_docs` over JSON-RPC on the
same API origin and bearer token:

POST to:

```text
https://api.zo.computer/zo-system-api/v1/mcp?workspace_id=<workspace-id>&catalog=scoped
```

Headers:

```http
Authorization: Bearer <zo-cloud-access-token>
Content-Type: application/json
Accept: application/json, text/event-stream
MCP-Protocol-Version: 2025-11-25
```

1. Read the topic-grouped index (or any `zo-docs:///...` page):

   ```json
   {"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"read_zo_docs","arguments":{"uri":"zo-docs:///index.md"}}}
   ```

2. Search across all guides, patterns, and action references:

   ```json
   {"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"read_zo_docs","arguments":{"query":"background queue","limit":10}}}
   ```

`resources/list` and `resources/read` remain available on the same endpoint and
return `result._meta["zo/docs_revision"]`. Documentation requires a valid Zo
Cloud API credential and workspace eligibility, but no action grant. A 401
calls for token refresh or sign-in; a 403 calls for checking workspace access.
Reading a guide does not prove its actions are callable by this principal.

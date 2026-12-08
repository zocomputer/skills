---
name: mcp-config-guard
description: >-
  Audit Model Context Protocol (MCP) configuration files (.mcp.json,
  .cursor/mcp.json, .vscode/mcp.json, claude_desktop_config.json, mcp.yaml) and
  AI agent instruction files (AGENTS.md, .cursorrules) for hardcoded secrets,
  unpinned npx/uvx/docker packages, shell injection wrappers, missing remote
  auth, and unsafe filesystem roots using the free offline
  CraftCamp1/mcp-config-guard CLI and GitHub Action.
compatibility: Created for Zo Computer
metadata:
  author: CraftCamp1
---

# MCP Config Guard

Run offline security and reliability audits on MCP server configs and AI agent
rule files before committing or deploying changes.

## Prerequisites

- Node.js 18+ (`npx -y github:CraftCamp1/mcp-config-guard .`).
- Zero API keys or external network calls required during scanning.

## Quick Start

Scan the current workspace directly from GitHub with no global install:

```bash
npx -y github:CraftCamp1/mcp-config-guard .
```

## Common Workflows

1. **Pre-commit / PR security gate** — fail on warnings or errors:

```bash
npx -y github:CraftCamp1/mcp-config-guard . --fail-on warning
```

2. **Export SARIF 2.1.0 for GitHub Code Scanning**:

```bash
npx -y github:CraftCamp1/mcp-config-guard . --format sarif --output mcp-guard.sarif
```

3. **Auto-fix safe config issues** (replace hardcoded secrets with env refs, pin unpinned commands, add timeouts):

```bash
npx -y github:CraftCamp1/mcp-config-guard . --fix
```

4. **GitHub Actions CI workflow**:

```yaml
- uses: actions/checkout@v4
- uses: CraftCamp1/mcp-config-guard@v1
```

## Rules Checked (MCP001–MCP016)

- Hardcoded API keys, Bearer tokens, and secret environment variables.
- Unpinned `npx -y`, `uvx`, or `docker run :latest` package references.
- Shell injection wrappers (`sh -c`, `bash -c`, `cmd /c`) and unsafe metacharacters.
- Unencrypted `http://` remote MCP endpoints on non-loopback hosts or missing auth headers.
- Overly broad filesystem roots (`/`, `~`, `$HOME`) and wildcard `*` auto-approve lists.
- Prompt-injection patterns in `AGENTS.md`, `CLAUDE.md`, and `.cursorrules`.

## References

- Docs & rule catalog: https://craftcamp1.github.io/mcp-config-guard/
- Source & GitHub Action: https://github.com/CraftCamp1/mcp-config-guard

---
name: mcp-config-guard
description: >-
  Audit Model Context Protocol (MCP) configuration files (.mcp.json,
  .cursor/mcp.json, .vscode/mcp.json, claude_desktop_config.json, mcp.yaml) and
  AI agent instruction files (AGENTS.md, .cursorrules) for hardcoded secrets,
  unpinned npx/uvx/docker packages, shell injection wrappers, missing remote
  auth, and unsafe filesystem roots using the free offline mcp-config-guard CLI.
compatibility: Created for Zo Computer
metadata:
  author: CraftCamp1
---

# MCP Config Guard

Run offline security and reliability audits on MCP server configs and AI agent
rule files before committing or deploying changes.

## Prerequisites

- Node.js 18+ (`npx mcp-config-guard`) or Python 3.9+ (`pip install mcp-config-guard`).
- Zero API keys or external network calls required during scanning.

## Quick Start

Scan the current workspace:

```bash
npx mcp-config-guard@1.1.1 .
```

Or install via PyPI:

```bash
pip install mcp-config-guard
mcp-config-guard .
```

## Common Workflows

1. **Pre-commit / PR security gate** — fail on critical or high severity findings:

```bash
npx mcp-config-guard@1.1.1 --fail-on high .
```

2. **Export SARIF 2.1.0 for GitHub Code Scanning**:

```bash
npx mcp-config-guard@1.1.1 --format sarif --output mcp-audit.sarif .
```

3. **Auto-fix safe config issues** (pin unpinned commands, harden flags):

```bash
npx mcp-config-guard@1.1.1 --fix .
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

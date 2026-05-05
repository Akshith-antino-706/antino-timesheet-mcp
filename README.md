# Antino Timesheet — editor integration

One source of truth (an MCP server + a small core lib) wrapped for three editors:

| Editor | Mechanism | Path |
|---|---|---|
| Claude Code | MCP server + `/timesheet` slash command | [`packages/mcp`](packages/mcp/) + [`claude-code/`](claude-code/) |
| Cursor | Same MCP server, registered via Cursor's MCP settings | [`packages/mcp`](packages/mcp/) |
| VS Code | `.vsix` extension with status bar + commands | [`packages/vscode-extension`](packages/vscode-extension/) |

The **only thing each surface stores** is `~/.antino/config.json`:

```json
{
  "api_base_url": "https://rms2-be.antino.ca/api/v1",
  "bearer_token": "eyJ...",
  "repo_mappings": [
    { "repo_key": "git:github.com/antino/blive-dtm", "project_id": "df27...", "project_name": "Blive DTM" }
  ]
}
```

`developer_id` and `email` are decoded from the JWT — you only paste the token.

## Build

Requires Node 18+.

```bash
cd antino-timesheet
npm install
npm run build
```

This compiles:
- `packages/core/dist/`
- `packages/mcp/dist/`
- `packages/vscode-extension/dist/`

## Install per surface

### Claude Code

```bash
claude mcp add antino-timesheet -- node "$PWD/packages/mcp/dist/index.js"
mkdir -p ~/.claude/commands
cp claude-code/commands/timesheet.md ~/.claude/commands/
```

Then in any session: `/mcp__antino-timesheet__login` (paste JWT once), then `/timesheet`.

Full notes: [`claude-code/README.md`](claude-code/README.md).

### Cursor

Cursor's MCP settings live in **Settings → Cursor Settings → MCP**. Add:

```json
{
  "mcpServers": {
    "antino-timesheet": {
      "command": "node",
      "args": ["/absolute/path/to/antino-timesheet/packages/mcp/dist/index.js"]
    }
  }
}
```

Then in Cursor's chat: ask "log my Antino time" — Cursor will discover the tools and walk through it. First run, ask it to call `login` with your JWT.

### VS Code

Package and install the `.vsix`:

```bash
cd packages/vscode-extension
npm install -g @vscode/vsce
vsce package        # produces antino-timesheet-vscode-0.1.0.vsix
code --install-extension antino-timesheet-vscode-0.1.0.vsix
```

Commands available via Cmd-Shift-P:

- **Antino: Login** — paste your JWT
- **Antino: Set project for this workspace**
- **Antino: Quick-log entry for today** — also bound to clicking the status bar
- **Antino: Log timesheet entry…** — full form (custom date, minutes, etc.)

The status bar item shows the current workspace's project mapping.

## Getting a fresh JWT

Tokens expire in ~1 hour. To grab one:

1. Open https://nexus.antino.ca and log in.
2. DevTools → Network → click any `rms2-be.antino.ca` request.
3. Copy the `Authorization` header value, minus the `Bearer ` prefix.
4. Run the `login` command in your editor and paste it.

> **TODO**: when the auth team shares the login/refresh endpoint, swap the paste flow for `login_with_credentials(email, password)` and persistent refresh tokens. The plumbing is already in `core/api.ts`.

## How project mapping works

Each repo is keyed by its git remote URL (normalised: `git:github.com/foo/bar`). If there's no remote, it falls back to the absolute path. You bind a repo to a project once with `set_project_for_repo` (CLI/MCP) or `Antino: Set project for this workspace` (VS Code). Subsequent log entries auto-resolve the project.

## Developer notes

- Core lib is `@antino/timesheet-core`. Pure Node, no editor deps. All API calls and config IO go through it.
- The MCP server is a thin dispatcher around the core; adding a tool means adding a case in `packages/mcp/src/index.ts`.
- The VS Code extension is also a thin wrapper. New commands go in `packages/vscode-extension/src/extension.ts` and `contributes.commands` in its `package.json`.

## What's intentionally not here

- Passive time tracking (file-watch, idle detection). Adds noise and only helps the editor surface, not Claude Code. Easy to add to the VS Code extension later if desired.
- A login flow against the auth API. Pending the endpoint spec.
- Bulk operations (week fill, copy yesterday). Trivial to add as new MCP tools once the basic flow is validated.

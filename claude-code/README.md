# Claude Code integration

Two pieces:

1. **MCP server** — gives Claude the `login`, `list_projects`, `set_project_for_repo`, `log_entry`, etc. tools.
2. **`/timesheet` slash command** — a recipe Claude follows to summarise the session and call those tools.
3. *(Optional)* a **Stop hook** that prints a reminder when the session ends.

## 1. Register the MCP server

After `npm run build` in the workspace root:

```bash
claude mcp add antino-timesheet \
  -- node /absolute/path/to/antino-timesheet/packages/mcp/dist/index.js
```

Or once the package is published to a registry:

```bash
claude mcp add antino-timesheet -- npx -y antino-timesheet-mcp
```

Verify:

```bash
claude mcp list
```

## 2. Install the slash command

Copy `commands/timesheet.md` into `~/.claude/commands/` (user-level, available everywhere) or `<project>/.claude/commands/` (project-only):

```bash
mkdir -p ~/.claude/commands
cp commands/timesheet.md ~/.claude/commands/
```

Now `/timesheet` is available inside Claude Code.

## 3. (Optional) Stop hook

Add to `~/.claude/settings.json`:

```json
{
  "hooks": {
    "Stop": [
      {
        "matcher": "*",
        "hooks": [
          { "type": "command", "command": "/absolute/path/to/antino-timesheet/claude-code/hooks/stop-suggest.sh" }
        ]
      }
    ]
  }
}
```

`chmod +x` the script first.

## First-time use

1. Get a fresh JWT from nexus.antino.ca: open DevTools → Network → click any timesheet request → copy the `Authorization` header value (without the `Bearer ` prefix).
2. In Claude Code: `/mcp__antino-timesheet__login` and paste the token.
3. In your repo: `/timesheet` — Claude will pick a project the first time, then auto-bind it for future runs.

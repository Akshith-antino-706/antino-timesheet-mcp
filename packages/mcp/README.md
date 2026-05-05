# antino-timesheet-mcp

MCP server that fills your [Antino](https://nexus.antino.ca) timesheet from Claude Code, Cursor, or any MCP-aware client.

## Install in Claude Code

```bash
claude mcp add antino-timesheet -- npx -y antino-timesheet-mcp
```

Then drop the slash command:

```bash
mkdir -p ~/.claude/commands
curl -fsSL https://raw.githubusercontent.com/Akshith-antino-706/antino-timesheet-mcp/main/claude-code/commands/timesheet.md \
  -o ~/.claude/commands/timesheet.md
```

## Install in Cursor

In Cursor's MCP settings, add:

```json
{
  "mcpServers": {
    "antino-timesheet": {
      "command": "npx",
      "args": ["-y", "antino-timesheet-mcp"]
    }
  }
}
```

## First run

In your editor's chat, call the `login` tool with a fresh JWT from nexus.antino.ca (DevTools → Network → any request → `Authorization` header without the `Bearer ` prefix). The token is saved to `~/.antino/config.json`. Tokens expire in ~1 hour; rerun `login` when calls start failing with auth.

## Tools

- `login` — save bearer token
- `whoami` — show the logged-in developer
- `list_projects` — active projects you can log against
- `set_project_for_repo` — bind a repo (by git remote) to a project
- `get_project_for_repo` — look up the saved mapping
- `log_entry` — POST a timesheet entry; resolves project from repo if not given

`developer_id` and `email` are decoded from the JWT — you only paste the token.

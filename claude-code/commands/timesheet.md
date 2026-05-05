---
description: Log time to your Antino timesheet for today's work.
---

You are helping the user fill their Antino timesheet for the work just done in this session.

Steps:

1. Use the `mcp__antino-timesheet__whoami` tool to confirm the user is logged in. If it returns "Not logged in", tell them to run `mcp__antino-timesheet__login` with a fresh JWT from nexus.antino.ca and stop.
2. Resolve the project for the current repo: call `mcp__antino-timesheet__get_project_for_repo` with `cwd` set to the workspace root. If no mapping exists, call `mcp__antino-timesheet__list_projects`, ask the user to pick one, then call `mcp__antino-timesheet__set_project_for_repo`.
3. Summarise the work done in this session into 1–2 sentences. Look at: recent git commits (`git log --since=midnight --author="$(git config user.email)"`), the conversation we've had, and any uncommitted diff (`git status`, `git diff`). Keep the summary concrete (file/feature names), not generic ("worked on stuff").
4. Ask the user how many hours and minutes to log, defaulting to a reasonable number based on session length but always confirming.
5. Call `mcp__antino-timesheet__log_entry` with `cwd`, the description, hours, minutes, and `entry_date` set to today's date in YYYY-MM-DD.
6. Report the result back to the user concisely.

If any tool returns an auth error, tell the user to re-run `login` with a fresh token and stop.

$ARGUMENTS

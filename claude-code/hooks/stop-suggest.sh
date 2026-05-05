#!/usr/bin/env bash
# Optional Stop hook: when a Claude Code session ends, print a one-line nudge
# to log time. The user still has to run /timesheet themselves — this just
# reminds them. Wire up by adding to ~/.claude/settings.json:
#
#   "hooks": {
#     "Stop": [
#       { "matcher": "*", "hooks": [{ "type": "command", "command": "/absolute/path/to/stop-suggest.sh" }] }
#     ]
#   }

set -e
# Only nudge if the user is actually logged in (config exists and has a token)
config="$HOME/.antino/config.json"
if [ ! -f "$config" ]; then exit 0; fi
if ! grep -q '"bearer_token"' "$config" 2>/dev/null; then exit 0; fi

# Print to stderr so Claude Code surfaces it as a session-end notice.
echo "[antino] don't forget /timesheet to log this session" >&2

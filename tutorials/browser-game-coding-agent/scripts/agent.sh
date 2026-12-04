#!/bin/sh
# Usage: scripts/agent.sh <log-name> <prompt-file>
set -e
mkdir -p agent-logs .agent-config
log="agent-logs/$1.jsonl"

# CLAUDE_CONFIG_DIR and --bare keep your own Claude Code setup (CLAUDE.md, plugins, hooks, login)
# out of the run, so it uses only ANTHROPIC_API_KEY and what is in this folder.
CLAUDE_CONFIG_DIR="$PWD/.agent-config" claude -p "$(cat "$2")" \
  --bare --strict-mcp-config \
  --model claude-haiku-5-5 \
  --tools "Read,Edit,Bash" \
  --permission-mode acceptEdits \
  --allowedTools "Bash(npx playwright test *)" \
  --max-budget-usd 1 \
  --output-format stream-json --verbose > "$log"

node scripts/agent-summary.mjs "$log"

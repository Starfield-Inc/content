#!/usr/bin/env bash
# Runs Claude Code headless in game/ on the prompt in agent/prompt.txt and keeps the full log.
set -uo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
# An empty config folder: no personal settings, memory, plugins or login. Only ANTHROPIC_API_KEY.
export CLAUDE_CONFIG_DIR="$here/.claude-empty"
rm -rf "$CLAUDE_CONFIG_DIR" && mkdir -p "$CLAUDE_CONFIG_DIR"
cd "$here/../game"
echo "Claude Code $(claude --version)"
claude -p "$(cat "$here/prompt.txt")" \
  --bare --strict-mcp-config \
  --model "${TUTORIAL_MODEL:-claude-haiku-5-5}" \
  --tools Read,Write,Edit,Bash \
  --allowedTools "Read" "Write(src/mechanics.js)" "Edit(src/mechanics.js)" "Bash(npm test)" "Bash(npm test *)" "Bash(npm run bots *)" \
  --max-budget-usd 2 \
  --output-format stream-json --verbose \
  > "$here/log.jsonl"
echo "claude exit code: $?"
node "$here/summary.mjs" "$here/log.jsonl"

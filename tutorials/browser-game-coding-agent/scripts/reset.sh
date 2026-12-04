#!/bin/sh
# Back to the files a reader writes by hand: removes everything npm, the agent and the tests made.
set -e
cd "$(dirname "$0")/.."
rm -rf node_modules package.json package-lock.json index.html src public agent-logs .agent-config shots test-results playwright-report evidence images article.md tests/falls.spec.js
python3 - <<'PY'
from pathlib import Path
p = Path("game-spec.md")
text = p.read_text()
cut = text.find("\n## Falling")
if cut != -1:
    p.write_text(text[:cut].rstrip("\n") + "\n")
PY
ls -A

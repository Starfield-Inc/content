# Build a browser game with a coding agent and test it with Playwright (TT-041)

Claude Code, run headless, writes the first scene of Lantern Run (a small Phaser 3 platformer) from a short spec. Playwright plays the game in Chrome, checks the win, and catches a rule the game does not have yet.

## Files

| File | What it is |
|------|------------|
| `game-spec.md` | The game spec the reader writes. Step 05 appends `later/falling.md` to it. |
| `prompts/build.txt`, `prompts/falls.txt` | The two prompts given to Claude Code. |
| `scripts/agent.sh` | Runs Claude Code headless with an empty config, saves the log to `agent-logs/`. |
| `scripts/agent-summary.mjs` | Prints what the agent did and the cost Claude Code reported. |
| `playwright.config.js` | Starts the Vite dev server on port 5141 and uses the installed Chrome. |
| `tests/start.spec.js`, `tests/win.spec.js` | Browser tests: the scene loads, and a bot plays to the door. |
| `later/falling.md`, `later/falls.spec.js` | The rule and test added in step 05. |
| `index.html`, `src/` | Written by Claude Code. Not written by hand. |
| `steps.json`, `evidence/`, `article.src.md`, `article.md`, `images/` | Tutorial build files. |
| `scripts/reset.sh` | Removes everything npm, the agent and the tests made, and takes the Falling section out of the spec. |

## Run it

Needs Node 20.19 or newer, Google Chrome, Claude Code (`claude`) and `ANTHROPIC_API_KEY` in your shell.

```bash
sh scripts/reset.sh
npm init -y
npm pkg set type=module scripts.dev='vite --host 127.0.0.1 --port 5141 --strictPort'
npm install --save-exact phaser@3.90.0 vite@8.4.1 @playwright/test@1.65.2
sh scripts/agent.sh build prompts/build.txt
npx playwright test tests/start.spec.js tests/win.spec.js
cat later/falling.md >> game-spec.md && cp later/falls.spec.js tests/
npx playwright test tests/falls.spec.js   # fails: the rule is new
sh scripts/agent.sh falls prompts/falls.txt
npx playwright test
```

To play it yourself: `npm run dev` and open http://127.0.0.1:5141/.

Tutorial build: `python3 .claude/skills/tutorial-build/scripts/run_steps.py .` then `build_article.py .` from the same folder.

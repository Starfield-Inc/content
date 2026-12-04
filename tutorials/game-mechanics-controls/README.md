# Lantern Run mechanics and test bots (TT-042)

A Phaser 3 platformer scene where Claude Code writes the movement, jumping, collisions, keyboard and gamepad input and the follow camera from written rules. Playwright drives the controls in Chrome, and seeded bots play hundreds of runs and check every rule.

Package versions are pinned to exact versions in `game/package.json`, and `game/package-lock.json` is kept. Phaser is pinned to 3.90.0, the current release of Phaser 3 (npm's `latest` tag is Phaser 4).

| File | What it is |
|---|---|
| `game/RULES.md` | The mechanics as plain rules, and the contract for `src/mechanics.js` |
| `game/src/rules.js` | Every number the rules use, with overrides from the page address (`?set=coyoteMs:0`) |
| `game/src/level.js` | Seeded level generator and the fixed test levels |
| `game/src/scene.js` | The starter scene: drawing, roofs, sparks, goal, falls, and the calls into `mechanics.js` |
| `game/src/main.js` | Game setup and the `window.lantern` state hooks for tests and bots |
| `game/src/mechanics.js` | Written by Claude Code in step 4 (not in the starter) |
| `game/src/botlab.js` | The bot harness: fixed-step runs, rule checks, runner and masher bots |
| `game/tests/controls.spec.js` | Playwright tests of keyboard, gamepad and camera |
| `game/tests/fake-gamepad.js` | Replaces `navigator.getGamepads()` with a pad the test controls |
| `game/scripts/bots.mjs` | Runs the bots in Chrome and prints results (`npm run bots`) |
| `game/scripts/play.mjs` | Plays one level with the keyboard and saves screenshots |
| `game/scripts/look.mjs` | Opens a level and saves a screenshot without pressing anything |
| `game/scripts/browser.mjs` | Starts Vite on port 5142 and headless Chrome for the scripts |
| `agent/run.sh`, `agent/prompt.txt`, `agent/summary.mjs` | The headless Claude Code run, its prompt, and the log summary |
| `agent/log.jsonl` | The full saved log of the agent run |
| `steps.json` | The steps the runner replays |
| `article.src.md`, `article.md` | The tutorial |

Run (Node 20.19 or newer, Google Chrome, Claude Code; put `ANTHROPIC_API_KEY` in your environment for the agent step):

    cd game
    npm install
    npm run dev                      # play at http://localhost:5142
    ../agent/run.sh                  # Claude Code writes src/mechanics.js
    npm test                         # Playwright: keyboard, gamepad, camera
    npm run bots -- --seeds 1-200    # rule checks and 400 seeded bot runs
    npm run bots -- --sweep coyoteMs:0,50,100
    npm run bots -- --seeds 1-200 --set jumpBufferMs:0   # a broken rule, the bots fail

To start over, delete `game/src/mechanics.js`.

---
title: "Build a Browser Game with a Coding Agent and Test It with Playwright"
seo_title: "Build a Browser Game with a Coding Agent"
meta_description: "AI hackathon game guide: let Claude Code build a Phaser browser game, then test it in Chrome with Playwright."
---

# Build a browser game with a coding agent and test it with Playwright

You write a one-page spec for a small platformer, let Claude Code build it with Phaser 3 while you watch the log, and then let Playwright play the game in Chrome to decide whether it works.

**Time:** about 40 minutes. **Level:** intermediate. **You need:** Node.js 20.19 or newer, Google Chrome, Claude Code installed as the `claude` command, an Anthropic API key, and a terminal. **Tested:** 3 December 2026 on macOS with Node 20.20.2, Phaser 3.90.0, Vite 8.4.1, `@playwright/test` 1.65.2, Claude Code 2.1.334 on the model `claude-haiku-5-5`, and Google Chrome 158. Every package version is pinned. Check them again before you start a new project.

**Project files:** the spec, the prompts, the scripts, the tests and the saved agent logs are in [tutorials/browser-game-coding-agent](https://github.com/Starfield-Inc/content/tree/main/tutorials/browser-game-coding-agent) in the Starfield Labs content repository on GitHub. `scripts/reset.sh` takes the folder back to its starting point.

In an AI hackathon the judges have to play your game, so it has to run in their browser. A coding agent gets you a first version fast, and a browser test tells you whether it really works. This is part 1 of a series built around one small game, Lantern Run, for the Starfield Labs AI game hackathon ([event page](https://starfieldlabs.ai/ai-hackathons/ultimate-ai-game-hackathon)). For other events, see the [upcoming AI hackathons](https://starfieldlabs.ai/ai-hackathons/).

Your agent will write different code from the code in this article. That is expected. The spec and the tests are the same for everyone, and the tests decide.

## Why this matters

A coding agent says "done" at the end of every run. That sentence is not evidence. A game has to be played to be checked, and nobody wants to play the same level by hand after every change. A Playwright script that presses the arrow keys and reads the result does it in a few seconds, every time, and it gives the agent something real to aim at.

## See it running first

This is the finished first scene in Chrome. Playwright held the right arrow, jumped twice, picked up the lantern and reached the door. The test took the screenshot right after the win.

{{shot:04-win|Lantern Run in Chrome: three dark rooftops under a starry sky, an orange courier with a lantern at a brown door, and the words Lantern delivered! in the middle and under the game}}

The rest of the tutorial builds it from an empty folder.

## Step 1: Write the game spec

Start with words, not code. The spec is short and exact: sizes, speeds, where each rooftop is, and what the player sees at each moment. Exact numbers matter here for two reasons. The agent cannot guess them wrong, and your test can use them. The test knows the gap after roof A starts at x 300, so it knows where to jump.

The last section is a test hook. The game keeps a small object on `window` that says where the courier is and whether the player has won. A game draws on a canvas, so a test cannot read "Lantern delivered!" from the pixels. It can read `window.lanternRun`, and it can read the status line under the game, which is plain HTML.

Create a folder, and save this as `game-spec.md`:

{{file:game-spec.md}}

Everything is drawn with shapes, so the project has no image or sound files to license.

## Step 2: Create the project with npm

The project needs three packages: Phaser for the game, Vite to serve it to the browser, and Playwright to test it. Vite's starter template adds demo files this game does not need, so this project starts from a plain `package.json` instead. The `dev` script fixes the port, so the tests always know where the game is.

{{cmd:01-scaffold}}

{{shot:01-scaffold|Terminal output of npm install and npm ls showing @playwright/test 1.65.2, phaser 3.90.0 and vite 8.4.1}}

`npm install` added 20 packages. Phaser 3.90.0 is the last Phaser 3 release on npm. The `latest` tag on npm now points at Phaser 4, so if you leave out the version you get Phaser 4. This series stays on Phaser 3.

Playwright needs to know how to start the game and which browser to use. `channel: "chrome"` uses the Google Chrome you already have, so you do not need `npx playwright install`. The `webServer` block starts `npm run dev` before the tests and stops it after.

{{file:playwright.config.js}}

## Step 3: Write the tests before the game

Write two tests now, before there is a game. They are the definition of "it works".

`tests/start.spec.js` opens the page, waits for the game to publish its state, and checks that the courier stands on roof A at x 60 and the status line says `Find the lantern.`. Then it saves a screenshot.

{{file:tests/start.spec.js}}

`tests/win.spec.js` plays the game. It holds the right arrow and reads `window.lanternRun` every 30 milliseconds. When the courier stands on a roof and is in the last 50 pixels before a gap, it presses Space. It does not know anything about the agent's code. It only knows the spec.

{{file:tests/win.spec.js}}

## Step 4: Let Claude Code build the first scene

The prompt is four lines. It points at the spec, names the files to write, and tells the agent to run the tests and fix the game, not the tests, if one fails. Save it as `prompts/build.txt`:

{{file:prompts/build.txt}}

`scripts/agent.sh` runs Claude Code headless with that prompt. Read the flags before you run it, because each one is a choice:

- `-p` runs one prompt with no chat window and exits.
- `--bare` and `CLAUDE_CONFIG_DIR` keep your own Claude Code setup out of the run: no `CLAUDE.md`, hooks, plugins or saved login. The run uses only `ANTHROPIC_API_KEY`. Anyone who runs the script gets the same agent.
- `--tools` and `--allowedTools` limit what the agent can do. It can read and edit files in the folder. The only command it may run without asking is `npx playwright test`. Anything else is refused, because there is nobody there to approve it.
- `--max-budget-usd 1` stops the run if it costs more than one dollar.
- `--output-format stream-json` saves every step the agent takes to `agent-logs/`.

{{file:scripts/agent.sh}}

The log is a file of JSON lines. `scripts/agent-summary.mjs` prints the parts you want to see: which setup the run loaded, each tool call, the test results the agent saw, the cost that Claude Code reported, and the agent's own last message.

{{file:scripts/agent-summary.mjs}}

Put your key in the terminal (copy `.env.example` to `.env` and fill it in), then run the agent:

{{file:.env.example}}

```bash
set -a; source .env; set +a
```

Never paste a real key into code, a screenshot or a chat.

{{cmd:02-agent-build}}

{{shot:02-agent-build|Terminal output of the agent run: the setup line, the tool calls, two passed tests, 11 turns in 87 seconds and a cost of 0.0113 dollars}}

Read the log from the top. The third line says the run had 0 MCP servers and 0 plugins that are not built in, so nothing from a personal setup was loaded. Then the agent read the spec and the tests. It tried twice to write all the files in one shell command, and Claude Code refused both, because only `npx playwright test` was allowed. `--bare` mode gives the agent three tools, Bash, Edit and Read, and no separate tool for new files, so it created empty files with `printf` and filled them with Edit. It ran the two tests, saw 2 passed, and looked at the win screenshot. The run took 11 turns and 87 seconds. Claude Code reported a cost of $0.0113.

The last message says "I wrote `index.html` and three files in `src/`", then lists two: `src/main.js` and `src/FirstScene.js`. That is why you check files and tests, not the summary.

This is the page the agent wrote:

{{file:index.html}}

## Step 5: Open the game in Chrome

Run the first test yourself. Do not count the agent's test run. Yours is the one that counts.

{{cmd:03-start}}

{{out:03-start}}

{{shot:03-start|Lantern Run in Chrome before any key is pressed: the orange courier on the left roof, the lantern on the higher middle roof, the door on the right roof, and Find the lantern. under the game}}

The courier is at x 60 and y 420, standing on roof A. That is the center of a 40-pixel courier on a roof whose top is at y 440, as the spec says. To play it yourself, run `npm run dev` and open `http://127.0.0.1:5141/`.

## Step 6: Let Playwright play to the door

{{cmd:04-win}}

{{out:04-win}}

The bot jumped at x 251 and at x 573, picked up the lantern on the way, and reached the door after 3.8 seconds. The state says `"won"` and `hasLantern` is `true`. The screenshot at the top of this article is from this run.

## Step 7: Add a rule and watch the test catch it

Now change the spec. Falling into a gap should send the courier back to the start and count the fall. Add this section to the end of `game-spec.md`:

{{file:later/falling.md}}

And write its test as `tests/falls.spec.js`. It walks off roof A without jumping, waits a second and a half, and checks the fall count, the position and the status line.

{{file:later/falls.spec.js}}

In this project the two pieces wait in a `later/` folder, so the runs can add them at this point. If you type along, paste them in by hand instead.

{{cmd:05-add-rule}}

{{shot:05-add-rule|Terminal output: the Falling section at the end of game-spec.md and the three test files}}

Run the new test before you change anything. It should fail, and it does:

{{cmd:06-falls-fails}}

{{out:06-falls-fails}}

{{shot:06-falls-fails|Lantern Run in Chrome after the courier fell: the courier is gone from the screen and the status line still says Find the lantern.}}

This is what a missing feature looks like. The state shows `y` at about 1634: the courier is far below the screen and still falling. There is no `falls` field at all, so the test reports `Expected: 1` and `Received: undefined`. The screenshot shows the empty rooftops. If you see this, the test is doing its job. A test that passed here would be the bug.

## Step 8: Ask Claude Code to add the rule

The second prompt names the new section and tells the agent to keep the rest of the spec working, then run every test:

{{file:prompts/falls.txt}}

{{cmd:07-agent-falls}}

{{shot:07-agent-falls|Terminal output of the second agent run: four edits to src/FirstScene.js, three passed tests, 9 turns in 42 seconds and a cost of 0.0044 dollars}}

The agent edited `src/FirstScene.js` four times and ran all three tests, which passed. One Python command was refused on the way, for the same reason as before. The run took 9 turns and 42 seconds, and Claude Code reported $0.0044. The two runs together cost $0.0157.

The agent's last message names a gap: no test covers a fall while the courier carries the lantern. That is true. The spec asks for it, and only the code covers it. It is a good next test to write.

This is the scene after both runs. Your agent's file will look different.

{{file:src/FirstScene.js}}

`fall()` uses Phaser's `body.reset(x, y)`, which moves the body and clears its speed in one call. The test checks the result, not this choice.

## Step 9: Run every test again

{{cmd:08-all-tests}}

{{out:08-all-tests}}

{{shot:08-all-tests|Lantern Run in Chrome after a fall: the courier back on the left roof and Falls: 1 under the game}}

All 3 tests passed in 11.4 seconds. In the falls test the courier came back to x 60 with `falls` at 1, and the status line says `Falls: 1`. The start test and the win test still pass, so the new rule did not break the old ones.

## Troubleshooting

- **`Error: http://127.0.0.1:5141 is already used`.** Something else uses port 5141, often an `npm run dev` you left open. Playwright starts its own server and will not share the port. Stop the other one, or change the port in both `package.json` and `playwright.config.js`.
- **`Chromium distribution 'chrome' is not found`** (the start of Playwright's message). Google Chrome is not installed where Playwright looks. Install Chrome, or remove the `channel` line and run `npx playwright install chromium`.
- **The agent log shows `not allowed or failed` lines.** The agent tried a command that is not on the allowed list. This happened in both runs here, and each time the agent found another way. If it gets stuck, add the command it needs to `--allowedTools` instead of switching permissions off.
- **The agent says the tests pass, but yours fail.** Trust your run. Read the failing line, then give the agent the error in a new prompt.
- **The win test fails with `hasLantern` still `false`.** The bot never reached the lantern. The courier probably jumps less high or less far than the spec says. Check the jump speed, gravity and run speed in the agent's code against the spec.

## Frequently asked questions

**Can a coding agent build a whole game?**

In this tutorial it built one small scene from a one-page spec, in 87 seconds for $0.0113, and the tests passed. It also got its own summary wrong, and it needed a second run for a rule added later. Give it a short, exact spec, one scene at a time, and a test it can run.

**How do I test a browser game automatically?**

Have the game publish its state on `window` and in a line of HTML, then use Playwright to open the page, press keys and read that state. The win test here holds the right arrow, jumps at the gaps, and checks for the win in about 4 seconds.

**Which engine should I use for a browser game?**

This series uses Phaser 3 with Vite, because it runs in any browser with no install for the player and its Arcade physics covers a platformer. The tutorial did not compare it with other engines.

## What to try next

- Write the test the agent suggested: pick up the lantern, fall, and check that the lantern is back on roof B.
- Add a second scene to the spec and a test that plays both.
- Let the bot read the gaps from `window.lanternRun` instead of fixed numbers, so the level can change.

## How this tutorial was tested

- Date: 3 December 2026. macOS on Apple silicon, Node 20.20.2, npm 10.8.2, Phaser 3.90.0, Vite 8.4.1, `@playwright/test` 1.65.2, Google Chrome 158.0.8127.89 through Playwright's `chrome` channel, Claude Code 2.1.334, model `claude-haiku-5-5`.
- Code in this article is copied from the project files by a script. The agent-written files, `index.html` and `src/FirstScene.js`, are from the clean run shown here.
- Every step was run from a clean state, then replayed in an empty folder with a fresh `npm install` and two new agent runs. The agent wrote different code in the replay: one 161-line `src/main.js` instead of `main.js` plus `FirstScene.js`. All the tests passed on both runs, and the falls test failed before the second agent run both times, as planned. The replay's agent runs cost $0.0150 and $0.0053.
- The game screenshots (the one at the top and the ones in Steps 5, 7 and 9) are real Chrome screenshots that the Playwright tests saved. The terminal images are rendered from the saved output of each run. They are not captures of a terminal window.
- The costs are the numbers Claude Code reported in its log for each run.
- In these runs the agent could see the tutorial's own build files. In its first run, both times, it read `README.md` and `steps.json`, which name the falling rule, and listed the `later/` folder without opening it. It did not build the rule. Your folder will not have those files.
- The Chrome-not-found message in Troubleshooting is taken from Playwright's source. That case was not run. The port message was reproduced.
- Not run: Windows, Linux, browsers other than Chrome, other Node versions, other models, Phaser 4, a gamepad, and a production build with `vite build`.

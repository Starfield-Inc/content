---
title: "Add game mechanics and controls with a coding agent and check them with test bots"
seo_title: "Game Mechanics and Controls with a Coding Agent"
meta_description: "AI hackathon game guide: add movement, physics, keyboard and gamepad controls with a coding agent, checked by test bots."
---

# Add game mechanics and controls with a coding agent and check them with test bots

You write the movement rules for a small Phaser 3 platformer, let Claude Code turn them into code, drive the keyboard, gamepad and camera with Playwright in Chrome, and check every rule with seeded bots that play 400 runs in a few seconds.

**Time:** about 60 minutes. **Level:** intermediate. **You need:** JavaScript basics, Node 20.19 or newer, Google Chrome, Claude Code, and an Anthropic API key. Part 1 of this series (a first game built by a coding agent) helps, but you do not need it: this part brings its own starter scene. **Tested:** 3 December 2026 with Node 20.20.2, Phaser 3.90.0, Vite 8.4.1, `@playwright/test` 1.65.2, Google Chrome 158, Claude Code 2.1.334 and the model `claude-haiku-5-5`, on macOS. Versions are pinned to exact numbers in `package.json`. Phaser 3.90.0 is the current Phaser 3 release; npm's `latest` tag now points to Phaser 4, so pin the version or you get a different engine.

**Project files:** the starter game, the agent script and the test bots are in [tutorials/game-mechanics-controls](https://github.com/Starfield-Inc/content/tree/main/tutorials/game-mechanics-controls) in the Starfield Labs content repository on GitHub. This tutorial names each file by its path in that folder.

AI hackathon judges look at how a game plays and how stable it is. Writing the rules down first and testing them with bots catches the bugs a quick demo hides. This tutorial is part of a series for the [Starfield Labs AI game hackathon](https://starfieldlabs.ai/ai-hackathons/ultimate-ai-game-hackathon).

## Why this matters

How a game feels comes down to a handful of numbers: how fast the character runs, how high it jumps, how forgiving a late jump is. When a coding agent writes the movement code, you cannot read every line to check those numbers. You can write them down as rules and let a browser test and a set of bots check each one, every time the code changes. The agent's code will differ from run to run. The rules and the checks stay the same.

## See it running first

This is the finished scene in Chrome, captured by a Playwright script that plays the level with the keyboard. The courier is in the air over a chimney spark, with the camera following.

{{shot:06-play|Lantern Run in Chrome: the courier with a glowing lantern jumps over an orange chimney spark between night-time rooftops}}

The rest of the tutorial builds the mechanics behind it from a starter scene that cannot move at all.

## Step 1: Set up the starter project

The project has two folders. `game/` is the Vite project the agent works in. `agent/` holds the script that runs Claude Code. Keeping them apart means the agent only sees the game, the rules and the tests.

Copy both folders from the project folder on GitHub (the link is under the time and level at the top). The starter has no `game/src/mechanics.js`, because the agent writes that file in Step 4. If your copy has one, delete it. `game/package.json` pins Phaser, Vite and Playwright to exact versions and defines the `dev`, `test` and `bots` scripts.

Install and check the versions. The last line checks that Claude Code is installed; see the Claude Code documentation for how to install it on your system.

{{cmd:01-install}}

{{shot:01-install|Terminal output of npm install: Playwright 1.65.2, Phaser 3.90.0, Vite 8.4.1 and Claude Code 2.1.334}}

Playwright normally downloads its own browser. This project uses the Chrome you already have (`channel: 'chrome'` in `game/playwright.config.js`), so nothing else is downloaded.

### What the starter gives you

You do not change these files. Each one is in the project folder at the path shown.

- `game/src/scene.js` draws the night sky, builds the rooftops, places the chimney sparks and the lantern post at the end, and ends the run when the courier falls below the screen. It does not move the courier. It calls three functions from `src/mechanics.js` and loads that file with `import.meta.glob`, so the page still opens before the file exists.
- `game/src/level.js` builds each level from a seed. The same seed gives the same rooftops on every machine, which is what makes the bot runs later repeatable. Its fixed test levels are used by the rule checks.
- `game/index.html` is the page Vite serves.
- `game/scripts/browser.mjs` starts Vite on port 5142 and a headless Chrome for the scripts. `game/scripts/look.mjs` uses it to open a level, wait two seconds without pressing anything, and save a screenshot.

If you built part 1, you can do the same in your own game: keep drawing and level code in the scene, and put everything about movement in one file with three functions.

The one starter file to read is `main.js`. It creates the game and adds a small `window.lantern` object. Tests and bots read the courier's position, speed and camera through it. It never moves the courier.

{{file:game/src/main.js}}

Open level 33 with `look.mjs`:

{{cmd:02-starter}}

{{shot:02-starter|The starter scene in Chrome: rooftops, a courier standing at the start, and the message src/mechanics.js is not written yet}}

The courier stands where it was placed. It is not even pulled down onto the roof, because gravity is one of the rules nobody has written yet.

## Step 2: Write the mechanics as rules

Before any code, write down how the courier moves. Each rule says one thing that a test can check. Numbers are named, not written into the sentences, so a test can change one and see what happens.

{{file:game/RULES.md}}

Three rules are there because of how the bots work. Rule 9 says timers count only the `dt` the game passes in. The bots run frames much faster than real time, so code that reads a clock would get different answers in a bot run and in a real game. Rule 5 (a jump starts on a press, not a hold) makes the jump buffer testable. And the contract at the end tells the agent that bots call `stepCourier` with their own controls, so movement must not hide in `readControls`.

The numbers live in one file. The block at the bottom lets a test change a rule from the page address, for example `?set=coyoteMs:0`. It runs before any other module reads `RULES`.

{{file:game/src/rules.js}}

The jump height and the coyote time in this file were picked from bot runs. Step 7 shows the runs and the values that did not work.

## Step 3: Write the tests first

Two kinds of checks decide whether the agent's code is right. Playwright tests press real keys in Chrome and read the result. The bot harness (Step 6) plays many runs in fixed steps. Both exist before the agent starts, and the agent is told to make them pass.

The Playwright tests run the game in real time, so each number gets some room. A small tracker in the page records the courier's highest point and top speed on every frame, so a test does not miss the peak of a jump between two reads. `game/playwright.config.js` starts Vite on port 5142, uses your installed Chrome and runs the tests one at a time (`workers: 1`).

{{file:game/tests/controls.spec.js}}

### Testing a gamepad with no gamepad

Chrome only reports a gamepad that is plugged in, and the test machine has none. So the test replaces `navigator.getGamepads()` before the game loads, with one pad in the standard layout. Phaser asks for the pads on every frame, so whatever the test writes into `window.fakePad` reaches the game on the next frame.

{{file:game/tests/fake-gamepad.js}}

One detail matters: Phaser's `Gamepad.update()` skips a pad whose `timestamp` is older than the moment Phaser first saw it. A fixed timestamp of `0` would mean every button press is ignored. The getter returns the current time, so the pad always looks fresh.

This checks that the game reads the standard gamepad API correctly. It does not check a real controller's drivers, stick drift or button layout.

Run the tests now, before any mechanics exist. All five should fail. This step expects exit code 1.

{{cmd:03-red}}

{{shot:03-red|Terminal output of npm test: all five Playwright tests failed, the first because the courier never stands on the roof}}

The first failure says the courier never stood on the roof: `onGround` stayed `false` for 3 seconds. That is the right reason, since nothing applies gravity or collisions yet.

## Step 4: Let Claude Code write the mechanics

The prompt is short. The rules and the tests carry the detail.

{{file:agent/prompt.txt}}

`agent/run.sh` runs Claude Code in headless mode (`claude -p`) inside `game/`. Open it in the project folder and read the flags before you run it:

- `--bare` and an empty `CLAUDE_CONFIG_DIR` keep your own Claude Code setup out of the run: no personal settings, memory, hooks, plugins or login. The only credential is `ANTHROPIC_API_KEY` from the environment.
- `--strict-mcp-config` with no MCP config loads no MCP servers.
- `--allowedTools` lets the agent read files, write only `src/mechanics.js`, and run only `npm test` and `npm run bots`.
- `--max-budget-usd 2` stops the run if it costs more than 2 dollars.
- `--output-format stream-json --verbose` saves every step to `agent/log.jsonl`.

At the end, `run.sh` calls `agent/summary.mjs`, which turns the saved log into a short report. It also replaces your home folder path in the log with `~` before you share the log.

Put your key in the environment and run it:

```bash
export ANTHROPIC_API_KEY=your-key-here
```

Never paste a real key into a file you share, a screenshot or a chat.

{{cmd:04-agent}}

{{shot:04-agent|Terminal output of agent/run.sh: 13 tool calls, the tests pass, 14 turns in 113 seconds for 0.0174 dollars}}

The second line of the report is the check that your own setup stayed out: 0 MCP servers, 0 plugins of your own (the 5 plugins listed are built into Claude Code), and the key came from `ANTHROPIC_API_KEY`. The tool list shows Bash, Edit and Read. Write is missing even though `run.sh` asks for it, so the agent wrote the file with Edit.

The run took 14 turns and 113 seconds and cost $0.0174. The agent read the rules, the scene and the tests, tried to write the file with a shell heredoc (Claude Code refused that command), then wrote it with Edit. It ran the bots and the Playwright tests before it stopped. Claude Code ran read-only commands such as `cat` and `grep` without them being on the allowed list. In the replay run the agent also tried to write debug files to `scripts/` and `/tmp`, and Claude Code refused both because they were not on the list. The full run is in `agent/log.jsonl`.

The file the agent wrote in this run is in the project folder at `game/src/mechanics.js`. It has the three functions the contract asks for. `setupMechanics` turns on gravity and adds the collisions, the spark and goal overlaps and the camera. `readControls` reads the keyboard and pad 1. `stepCourier` does the running, the jump buffer, coyote time and the fall limit.

Your agent will write different code. The replay of this tutorial ran the agent again and got a different file. That is expected. What matters is that the tests and the bots pass. Three things are worth checking in any version. Every number comes from `RULES` at the moment it is used. Coyote time and the jump buffer are counted down with `dt`. And the jump speed is `sqrt(2 * gravity * jumpHeight)`, as rule 6 says.

## Step 5: Drive the controls with Playwright

Run the tests again, now that `src/mechanics.js` exists.

{{cmd:05-tests}}

{{out:05-tests}}

All five passed. Every jump rose 115.0 px against a rule of 120 px. That gap is not a bug in the agent's code. This version lets Arcade Physics apply gravity, and Arcade steps 60 times a second and slows the body before it moves it. With a take-off speed of 600 px/s and gravity of 1500 px/s², that adds up to 115 px instead of the 120 px the formula gives. The agent's code in the replay applied gravity itself, after the physics step, and its jumps rose 125 px. Both are inside the room the checks allow: 10% in the tests and 6% in the bot rule check below.

The camera test saved this screenshot after 2.5 seconds of holding the right arrow on the flat test level. The camera has scrolled 162 px and the courier is 436 px from the left edge of the screen, inside the middle band the test asks for.

{{shot:05-tests|Chrome screenshot of the flat test level: the courier with its lantern near the middle of the screen after the camera scrolled}}

### Play a whole level with the keyboard

The tests check each control on its own. `scripts/play.mjs` plays level 33 from start to end with the keyboard, the way a person would: it holds the right arrow and taps Space near each roof edge and each spark. It reads the state through `window.lantern` and presses keys through Playwright, so it goes through the same keyboard code a player does. The script is in the project folder at `game/scripts/play.mjs`.

{{cmd:06-play}}

{{out:06-play}}

The courier reached the lantern post at x 4353 after 19.6 seconds and 14 presses of Space. The camera had scrolled 3611 px by the end. The screenshot at the top of this tutorial was taken during this run.

## Step 6: Run seeded bots and read the results

The Playwright tests run in real time, so they are slow and their numbers wobble a little. The bots do the opposite. `src/botlab.js` stops Phaser's own loop and calls `game.headlessStep()` with exactly 1/60 of a second each time, with no drawing. Every run takes the same steps, so the same seed gives the same result on every machine, as fast as the computer can go.

The harness has three parts:

- **Rule checks.** Ten short runs on fixed test levels, one per rule: top speed, stopping, jump height, coyote time just inside and just outside the limit, the jump buffer just inside and outside, a spark hit, the goal and a fall.
- **Frame checks.** On every frame of every run, the harness checks rules that must always hold: never faster than `runSpeed`, never falling faster than `maxFallSpeed`, never inside a roof, and the run ends on the frame after the courier touches a spark or the goal.
- **Seeded bots.** For each seed, a runner bot tries to finish the level and a masher bot presses things at random. The runner's jump timing is off by a few frames, from 6 frames early to 3 frames late, the way a person's is. A late jump only works because of coyote time.

All three parts are in `game/src/botlab.js` in the project folder. `game/scripts/bots.mjs` (`npm run bots`) opens the page with `?bots`, runs everything, prints a summary and saves the results to `results/`. It also takes `--sweep` and `--set`, which Steps 7 and 8 use.

{{cmd:07-bots}}

{{shot:07-bots|Terminal output of the bot run: all ten rule checks pass, the runner bot reached the goal on 200 of 200 seeds, 0 frames broke a rule}}

Read it from the top:

- All ten rule checks passed. The courier reached 95% of top speed after 7 frames (the rule allows 9) and stopped 6 frames after the key was released (the rule allows 8).
- 400 runs took 5.5 seconds.
- The runner bot reached the goal on all 200 seeds. The masher bot fell 192 times, was hit by a spark 6 times and ran out of time twice. The masher is not meant to win. Its job is to reach odd states.
- 0 frames broke a rule, across all 400 runs.
- The table shows the first five seeds. The widest gap in level 1 is 140 px, and the runner finished it at frame 966.

### Same seed, same result

Run the exact same command again. The script compares the new results with the saved file.

{{cmd:08-bots-again}}

{{shot:08-bots-again|Terminal output of the second bot run: the same results hash 34d0cabe7c22b7e2 and the line Same as the last saved run: yes}}

Both runs print the hash `34d0cabe7c22b7e2`, and the script reports that all 400 runs match frame for frame. If they did not match, the game would depend on something other than the seed and the inputs, such as a clock or `Math.random()`, and the script would fail.

The hash belongs to this version of `mechanics.js`. When the agent writes different code, the hash changes, even when the summary counts look the same. In the replay of this tutorial, the agent's second version gave the hash `1b81e449ef293cf2` on both of its runs.

## Step 7: Choose the numbers from bot runs

A sweep runs the rule checks and the 200 seeds once for each value of one rule.

For the jump height, I first wrote 110 px. The sweep shows why it ended at 120:

{{cmd:09-sweep-jump}}

{{shot:09-sweep-jump|Terminal output of the jump height sweep: 90 px clears 192 of 200 seeds, 100 px 199, 110 and 120 px all 200}}

At 90 px the runner bot fails 8 seeds, and at 100 px it fails one. 110 px is the lowest value that passes all 200 seeds, so a level with a slightly wider gap or a slightly later jump would fail at 110. 120 px keeps one step of room. The replay's version of the code, whose jumps rise 125 px, already passed all 200 seeds at 100 px. Run the sweep on your own agent's code before you trust a number. The rule checks pass at every height, because they check that the code does what the number says, not that the number is a good one. Only the seeded runs answer that second question.

For coyote time:

{{cmd:10-sweep-coyote}}

{{shot:10-sweep-coyote|Terminal output of the coyote time sweep: 0 ms clears 1 of 200 seeds, 50 ms 40, 100 ms all 200}}

With no coyote time the runner bot finished 1 level out of 200. Every level has ten jumps, and some of the runner's jumps come up to 3 frames (50 ms) after its back foot leaves the roof. At 50 ms it finished 40 levels (111 with the replay's version of the code). At 100 ms it finished all 200, so 100 ms is the lowest of the three values that passed.

Two level rules came from bot runs too, before these sweeps. The first lantern post was short enough that the runner bot sometimes jumped over it, so the post is now taller than a jump. And sparks used to sit in the middle of a roof, where a courier landing from a long jump could come down on top of one, so a spark now sits 200 px in from the start of a wide roof.

## Step 8: What a mistake looks like

Say someone wants tighter jumps and turns the jump buffer off by setting `jumpBufferMs` to 0. That should only remove the grace period before landing. Run the bots with that one change. This step expects exit code 1.

{{cmd:11-mistake}}

{{shot:11-mistake|Terminal output of the bot run with jumpBufferMs 0: three rule checks fail, the runner bot reached the goal on 0 seeds, RESULT FAIL}}

The courier no longer jumps at all. The jump height check reports 0.0 px, and the runner bot fell into the first gap on every seed, at frame 109. The reason is in the agent's code, in `game/src/mechanics.js`. A press sets `m.buffer = RULES.jumpBufferMs`, and a jump only starts when `m.buffer > 0`. With a buffer of 0, no press ever counts.

This is the kind of bug a quick demo hides: with the normal number the game plays fine. The bots found it in 2.2 seconds. One way to fix it is to let the press itself start a jump: check `pressed || m.buffer > 0` instead of `m.buffer > 0`. The agent's second version, in the replay, had the same bug and failed the same way. Your agent's version may not, and the same command will tell you.

The frame checks still report 0 broken frames here. They check limits, such as speed and walls, and a courier that never jumps breaks none of them. It is the rule checks and the seeded runs that catch it, which is why the harness has all three.

## Troubleshooting

- **Port 5142 is already in use.** Another Vite server or test run is still open. Stop it, or change `PORT` in `scripts/browser.mjs` and the port in `playwright.config.js`.
- **Playwright cannot find Chrome.** `channel: 'chrome'` needs Google Chrome installed in the usual place. Install Chrome, or remove `channel: 'chrome'` and run `npx playwright install chromium`.
- **The gamepad test fails but the keyboard tests pass.** Check that the fake pad's `timestamp` keeps moving. Phaser ignores a pad whose timestamp is older than the moment it first saw it.
- **The bots pass, then fail with `Same as the last saved run: NO`.** Something in `mechanics.js` depends on time or randomness. Look for `Date.now()`, `performance.now()`, `scene.time` or `Math.random()`.
- **A test passes alone and fails in the full run.** The tests use real time. A busy computer can drop frames. The tests run one at a time (`workers: 1`) to keep this rare.
- **The agent run stops with a budget message.** The run hit `--max-budget-usd`. Look at `agent/log.jsonl` to see where it spent its turns.

## Frequently asked questions

**How do I make game controls feel right?**

Write each control as a rule with a named number, then pick the numbers from runs instead of by feel alone. In this tutorial the bots showed that a jump of 110 px was the lowest that cleared all 200 levels, and that coyote time under 100 ms made late jumps fail. Then play it yourself: the bots tell you what works, not what feels good.

**What is a seeded test bot?**

A script that plays your game with inputs chosen from a seed, while the game runs in fixed time steps. The same seed always gives the same run. Here two runs of 400 games gave the same results hash, so a failing seed can be replayed exactly.

**Can I test gamepad input without a gamepad?**

Yes, for the browser side. Replace `navigator.getGamepads()` before the game loads with a fake pad in the standard layout, and change its buttons and axes from the test. That checks how your game reads the gamepad API. It does not test a real controller.

## What to try next

- Add a variable jump: releasing jump early cuts the jump short. Write it as a rule, add a rule check, and ask the agent to add it.
- Give the runner bot a reaction time from the seed and sweep it, to see how forgiving your levels are.
- Run the bots on every commit, so a change to one number cannot quietly break the game.

## How this tutorial was tested

- Date: 3 December 2026, on macOS on an Apple laptop. Node 20.20.2, Phaser 3.90.0, Vite 8.4.1, `@playwright/test` 1.65.2, Google Chrome 158, Claude Code 2.1.334, model `claude-haiku-5-5`.
- The code shown in this article is copied from the project files by a script. The files named only by path are in the same project folder. `game/src/mechanics.js` there is the file Claude Code wrote in the evidence run. The output comes from saved logs of real runs.
- The Claude Code run used the shared Anthropic API key and an empty config folder. Its log shows no MCP servers and no plugins other than the ones built into Claude Code. The evidence run cost $0.0174. An earlier full run, made before a fix to the log summary, cost $0.0184, and the replay run cost $0.0464 (39 turns).
- Every step was run from a clean state, then replayed in an empty copy of the folder with a fresh `npm install` and a new Claude Code run. The agent wrote different code in the replay, and all tests and bot runs passed on both.
- Screenshots of terminal steps are rendered from the saved output of the run. They are not captures of a terminal window. The game screenshots (the starter scene, the camera test and the keyboard run) are real Chrome screenshots taken by Playwright scripts, with the installed Chrome (`channel: 'chrome'`), headless.
- The gamepad was faked in the page by replacing `navigator.getGamepads()`. No real controller was used.
- Not run: a real gamepad, Windows and Linux, browsers other than Chrome, Node versions other than 20.20.2, a production build (`vite build`), Chrome DevTools MCP, and the fix suggested in Step 8. Chrome DevTools MCP is on the event's list of tools. It was not used, because every problem in this build was explained by the Playwright output and the state the page exposes through `window.lantern`, and the agent run is kept free of MCP servers on purpose.

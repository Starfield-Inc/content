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

![Lantern Run in Chrome: the courier with a glowing lantern jumps over an orange chimney spark between night-time rooftops](images/06-play.png)

The rest of the tutorial builds the mechanics behind it from a starter scene that cannot move at all.

## Step 1: Set up the starter project

The project has two folders. `game/` is the Vite project the agent works in. `agent/` holds the script that runs Claude Code. Keeping them apart means the agent only sees the game, the rules and the tests.

Copy both folders from the project folder on GitHub (the link is under the time and level at the top). The starter has no `game/src/mechanics.js`, because the agent writes that file in Step 4. If your copy has one, delete it. `game/package.json` pins Phaser, Vite and Playwright to exact versions and defines the `dev`, `test` and `bots` scripts.

Install and check the versions. The last line checks that Claude Code is installed; see the Claude Code documentation for how to install it on your system.

```bash
npm install && npm ls --depth=0 && claude --version
```

![Terminal output of npm install: Playwright 1.65.2, Phaser 3.90.0, Vite 8.4.1 and Claude Code 2.1.334](images/01-install.png)

Playwright normally downloads its own browser. This project uses the Chrome you already have (`channel: 'chrome'` in `game/playwright.config.js`), so nothing else is downloaded.

### What the starter gives you

You do not change these files. Each one is in the project folder at the path shown.

- `game/src/scene.js` draws the night sky, builds the rooftops, places the chimney sparks and the lantern post at the end, and ends the run when the courier falls below the screen. It does not move the courier. It calls three functions from `src/mechanics.js` and loads that file with `import.meta.glob`, so the page still opens before the file exists.
- `game/src/level.js` builds each level from a seed. The same seed gives the same rooftops on every machine, which is what makes the bot runs later repeatable. Its fixed test levels are used by the rule checks.
- `game/index.html` is the page Vite serves.
- `game/scripts/browser.mjs` starts Vite on port 5142 and a headless Chrome for the scripts. `game/scripts/look.mjs` uses it to open a level, wait two seconds without pressing anything, and save a screenshot.

If you built part 1, you can do the same in your own game: keep drawing and level code in the scene, and put everything about movement in one file with three functions.

The one starter file to read is `main.js`. It creates the game and adds a small `window.lantern` object. Tests and bots read the courier's position, speed and camera through it. It never moves the courier.

```javascript
import Phaser from 'phaser';
import { RULES } from './rules.js';
import { PROBE_LEVELS, VIEW } from './level.js';
import { RunScene } from './scene.js';

const params = new URLSearchParams(location.search);

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: VIEW.width,
  height: VIEW.height,
  backgroundColor: '#0d1326',
  input: { gamepad: true },
  physics: { default: 'arcade', arcade: { gravity: { y: 0 }, fps: 60, fixedStep: true } },
  scene: []
});
game.scene.add('run', RunScene, true, { seed: Number(params.get('seed') ?? 1), level: PROBE_LEVELS[params.get('level')] });

// A small window into the game for the Playwright tests and the bots.
// It reads state; it never moves the courier.
window.lantern = {
  game,
  rules: RULES,
  scene: () => game.scene.getScene('run'),
  state() {
    const s = game.scene.getScene('run');
    if (!s?.ready) return null;
    const b = s.courier.body;
    const cam = s.cameras.main;
    return {
      x: s.courier.x, y: s.courier.y, vx: b.velocity.x, vy: b.velocity.y,
      onGround: b.blocked.down || b.touching.down, outcome: s.outcome, frame: s.frame,
      camera: { scrollX: cam.scrollX, scrollY: cam.scrollY, width: cam.width, height: cam.height },
      controls: s.lastControls ?? null
    };
  }
};

if (params.has('bots')) {
  const { createBotLab } = await import('./botlab.js');
  window.botlab = createBotLab(game);
}
```
*File: `game/src/main.js`*

Open level 33 with `look.mjs`:

```bash
node scripts/look.mjs 33
```

![The starter scene in Chrome: rooftops, a courier standing at the start, and the message src/mechanics.js is not written yet](images/02-starter.png)

The courier stands where it was placed. It is not even pulled down onto the roof, because gravity is one of the rules nobody has written yet.

## Step 2: Write the mechanics as rules

Before any code, write down how the courier moves. Each rule says one thing that a test can check. Numbers are named, not written into the sentences, so a test can change one and see what happens.

```markdown
# Lantern Run: how the courier moves

A courier carries a lantern across rooftops at night. These are the rules for how the courier moves and what ends a run.
Every number lives in `src/rules.js`. Code reads the number from `RULES` each time it needs it and never copies it into a constant, so a test can change one rule from the page address.

## Running

1. Left or right held: the courier speeds up by `runAccel` px/s² toward `runSpeed` px/s and never goes faster than `runSpeed`.
2. Nothing held, or both held: the courier slows down by `runDecel` px/s² until it stops. It never turns around by itself.
3. In the air the courier can still steer, with `airControl` times the ground acceleration and slowdown.

## Jumping

4. Gravity pulls the courier down at `gravity` px/s². It never falls faster than `maxFallSpeed` px/s.
5. A jump starts when jump is pressed, not while it is held. Holding jump after landing does not jump again.
6. A full jump lifts the courier's feet `jumpHeight` px. The take-off speed is `sqrt(2 * gravity * jumpHeight)`.
7. Coyote time: for `coyoteMs` ms after the courier runs off an edge without jumping, a jump press still jumps.
8. Jump buffer: a jump pressed up to `jumpBufferMs` ms before the courier lands happens on the frame it lands.
9. Time for rules 7 and 8 is counted only from the `dt` the game passes in, never from a clock, so a test that runs frames faster than real time gets the same result.
10. One press makes at most one jump.

## What ends a run

11. Roofs are solid. The courier lands on top of a roof and stops against its side. It never ends up inside a roof.
12. A chimney spark is a hit: when the courier's body overlaps a spark's body, call `scene.endRun('hit')`. The spark's body is already smaller than its picture, so a near miss is not a hit.
13. Touching the lantern post at the end of the level is the goal: call `scene.endRun('goal')`.
14. Falling below the screen is a fall. The scene already handles this one.

## Controls

15. Keyboard: left arrow or A runs left, right arrow or D runs right, Space, W or up arrow jumps.
16. Gamepad 1 (standard layout): left stick or d-pad runs, button 0 (A on most pads) jumps. Stick values smaller than `stickDeadzone` count as zero.
17. Keyboard and gamepad work at the same time.

## Camera

18. The camera follows the courier smoothly and keeps it near the middle of the screen.
19. The camera never shows anything left of x = 0 or right of the end of the level.

## The file to write: `src/mechanics.js`

The scene in `src/scene.js` calls three functions from `src/mechanics.js`:

- `setupMechanics(scene)`, once when a run starts. Set up gravity, collisions, overlaps and the camera here.
- `readControls(scene)`, every frame. Return `{ left, right, jump }`, three booleans from the keyboard and gamepad.
- `stepCourier(scene, controls, dt)`, every frame after the physics step. `dt` is the frame time in ms. Running and jumping happen here.

The scene gives you `scene.courier` (a rectangle with an Arcade Physics body), `scene.roofs`, `scene.sparks` (static groups), `scene.goal` (a static body), `scene.level` (the level data, with `width`) and `scene.endRun(outcome)`.
Bots call `stepCourier` with their own controls instead of `readControls`, so keep all movement in `stepCourier`.
```
*File: `game/RULES.md`*

Three rules are there because of how the bots work. Rule 9 says timers count only the `dt` the game passes in. The bots run frames much faster than real time, so code that reads a clock would get different answers in a bot run and in a real game. Rule 5 (a jump starts on a press, not a hold) makes the jump buffer testable. And the contract at the end tells the agent that bots call `stepCourier` with their own controls, so movement must not hide in `readControls`.

The numbers live in one file. The block at the bottom lets a test change a rule from the page address, for example `?set=coyoteMs:0`. It runs before any other module reads `RULES`.

```javascript
// Every number the mechanics use. RULES.md says what each one means.
export const RULES = {
  runSpeed: 220,      // px per second, top speed on a roof
  runAccel: 1800,     // px per second squared, speeding up while a direction is held
  runDecel: 2400,     // px per second squared, slowing down when no direction is held
  airControl: 0.6,    // share of runAccel and runDecel that applies in the air
  gravity: 1500,      // px per second squared
  jumpHeight: 120,    // px the courier's feet rise on a full jump
  maxFallSpeed: 700,  // px per second
  coyoteMs: 100,      // a jump still works this long after running off an edge
  jumpBufferMs: 120,  // a jump pressed this long before landing still happens
  stickDeadzone: 0.25 // gamepad stick values smaller than this count as zero
};

// The bot harness and the mistake step change rules from the page address,
// for example ?set=coyoteMs:0. This runs before any other module reads RULES.
const set = new URLSearchParams(globalThis.location?.search ?? '').get('set');
for (const pair of set ? set.split(',') : []) {
  const [name, value] = pair.split(':');
  if (!(name in RULES) || !Number.isFinite(Number(value))) throw new Error(`unknown rule override ${pair}`);
  RULES[name] = Number(value);
}
```
*File: `game/src/rules.js`*

The jump height and the coyote time in this file were picked from bot runs. Step 7 shows the runs and the values that did not work.

## Step 3: Write the tests first

Two kinds of checks decide whether the agent's code is right. Playwright tests press real keys in Chrome and read the result. The bot harness (Step 6) plays many runs in fixed steps. Both exist before the agent starts, and the agent is told to make them pass.

The Playwright tests run the game in real time, so each number gets some room. A small tracker in the page records the courier's highest point and top speed on every frame, so a test does not miss the peak of a jump between two reads. `game/playwright.config.js` starts Vite on port 5142, uses your installed Chrome and runs the tests one at a time (`workers: 1`).

```javascript
import { test, expect } from '@playwright/test';
import { BUTTON, installFakeGamepad } from './fake-gamepad.js';

// The tests run the game in real time, so the numbers get some room either side.
async function open(page, query = 'level=flat') {
  await page.goto(`/?${query}`);
  await page.waitForFunction(() => window.lantern?.state()?.frame > 30);
  // Track the courier's highest point and top speed on every frame.
  await page.evaluate(() => {
    const scene = window.lantern.scene();
    window.track = { minY: Infinity, maxVx: -Infinity, minVx: Infinity };
    scene.events.on('postupdate', () => {
      const b = scene.courier.body;
      window.track.minY = Math.min(window.track.minY, scene.courier.y);
      window.track.maxVx = Math.max(window.track.maxVx, b.velocity.x);
      window.track.minVx = Math.min(window.track.minVx, b.velocity.x);
    });
  });
  return { rules: await page.evaluate(() => window.lantern.rules) };
}
const state = (page) => page.evaluate(() => window.lantern.state());
const track = (page) => page.evaluate(() => window.track);
const resetTrack = (page) => page.evaluate(() => { window.track = { minY: Infinity, maxVx: -Infinity, minVx: Infinity }; });

test('the courier lands and stands on the roof', async ({ page }) => {
  await open(page);
  await expect.poll(async () => (await state(page)).onGround, { timeout: 3000 }).toBe(true);
});

test('arrow keys and A/D run at top speed', async ({ page }) => {
  const { rules } = await open(page);
  const x0 = (await state(page)).x;
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(800);
  await page.keyboard.up('ArrowRight');
  expect((await track(page)).maxVx).toBeCloseTo(rules.runSpeed, 0);
  expect((await state(page)).x - x0).toBeGreaterThan(120);
  await page.waitForTimeout(400);
  expect(Math.abs((await state(page)).vx)).toBeLessThan(1);
  await page.keyboard.down('a');
  await page.waitForTimeout(500);
  await page.keyboard.up('a');
  expect((await track(page)).minVx).toBeCloseTo(-rules.runSpeed, 0);
  await page.keyboard.down('d');
  await page.waitForTimeout(300);
  expect((await state(page)).vx).toBeGreaterThan(0);
  await page.keyboard.up('d');
});

test('Space, W and the up arrow jump about jumpHeight', async ({ page }) => {
  const { rules } = await open(page);
  for (const key of ['Space', 'w', 'ArrowUp']) {
    await expect.poll(async () => (await state(page)).onGround).toBe(true);
    const y0 = (await state(page)).y;
    await resetTrack(page);
    await page.keyboard.down(key);
    await page.waitForTimeout(700);
    await page.keyboard.up(key);
    const rise = y0 - (await track(page)).minY;
    console.log(`${key}: rose ${rise.toFixed(1)} px (rule ${rules.jumpHeight})`);
    expect(rise).toBeGreaterThan(rules.jumpHeight * 0.9);
    expect(rise).toBeLessThan(rules.jumpHeight * 1.1);
  }
});

test('gamepad stick and d-pad run, button A jumps', async ({ page }) => {
  await page.addInitScript(installFakeGamepad);
  const { rules } = await open(page);
  await page.evaluate(() => window.fakePad.stick(1));
  await page.waitForTimeout(700);
  expect((await track(page)).maxVx).toBeCloseTo(rules.runSpeed, 0);
  await page.evaluate(() => window.fakePad.stick(0.15));
  await page.waitForTimeout(400);
  expect(Math.abs((await state(page)).vx)).toBeLessThan(1);
  await page.evaluate((b) => window.fakePad.button(b, true), BUTTON.DPAD_LEFT);
  await page.waitForTimeout(400);
  expect((await state(page)).vx).toBeLessThan(0);
  await page.evaluate((b) => window.fakePad.button(b, false), BUTTON.DPAD_LEFT);
  await page.waitForTimeout(400);
  const y0 = (await state(page)).y;
  await resetTrack(page);
  await page.evaluate((b) => window.fakePad.button(b, true), BUTTON.A);
  await page.waitForTimeout(700);
  await page.evaluate((b) => window.fakePad.button(b, false), BUTTON.A);
  const rise = y0 - (await track(page)).minY;
  console.log(`gamepad A: rose ${rise.toFixed(1)} px (rule ${rules.jumpHeight})`);
  expect(rise).toBeGreaterThan(rules.jumpHeight * 0.9);
});

test('the camera starts at the left edge and follows the courier', async ({ page }) => {
  await open(page);
  expect((await state(page)).camera.scrollX).toBe(0);
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(2500);
  const s = await state(page);
  await page.keyboard.up('ArrowRight');
  const onScreen = s.x - s.camera.scrollX;
  console.log(`courier x ${s.x.toFixed(0)}, camera scrollX ${s.camera.scrollX.toFixed(0)}, courier ${onScreen.toFixed(0)} px from the left edge`);
  expect(s.camera.scrollX).toBeGreaterThan(0);
  expect(onScreen).toBeGreaterThan(s.camera.width * 0.3);
  expect(onScreen).toBeLessThan(s.camera.width * 0.7);
  await page.screenshot({ path: 'shots/camera.png' });
});
```
*File: `game/tests/controls.spec.js`*

### Testing a gamepad with no gamepad

Chrome only reports a gamepad that is plugged in, and the test machine has none. So the test replaces `navigator.getGamepads()` before the game loads, with one pad in the standard layout. Phaser asks for the pads on every frame, so whatever the test writes into `window.fakePad` reaches the game on the next frame.

```javascript
// Chrome only reports a gamepad that is plugged in, and none is plugged in here.
// This runs in the page before the game loads and replaces navigator.getGamepads()
// with one pad in the standard layout that the test controls through window.fakePad.
export function installFakeGamepad() {
  const buttons = Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 }));
  const pad = {
    id: 'Fake standard gamepad (Playwright)', index: 0, connected: true, mapping: 'standard',
    axes: [0, 0, 0, 0], buttons,
    // Phaser ignores a pad whose timestamp is older than the moment it first saw it.
    get timestamp() { return performance.now(); }
  };
  Object.defineProperty(navigator, 'getGamepads', { value: () => [pad, null, null, null] });
  window.fakePad = {
    button(index, down) { buttons[index] = { pressed: down, touched: down, value: down ? 1 : 0 }; },
    stick(x, y = 0) { pad.axes[0] = x; pad.axes[1] = y; }
  };
}

export const BUTTON = { A: 0, DPAD_LEFT: 14, DPAD_RIGHT: 15 };
```
*File: `game/tests/fake-gamepad.js`*

One detail matters: Phaser's `Gamepad.update()` skips a pad whose `timestamp` is older than the moment Phaser first saw it. A fixed timestamp of `0` would mean every button press is ignored. The getter returns the current time, so the pad always looks fresh.

This checks that the game reads the standard gamepad API correctly. It does not check a real controller's drivers, stick drift or button layout.

Run the tests now, before any mechanics exist. All five should fail. This step expects exit code 1.

```bash
npm test
```

![Terminal output of npm test: all five Playwright tests failed, the first because the courier never stands on the roof](images/03-red.png)

The first failure says the courier never stood on the roof: `onGround` stayed `false` for 3 seconds. That is the right reason, since nothing applies gravity or collisions yet.

## Step 4: Let Claude Code write the mechanics

The prompt is short. The rules and the tests carry the detail.

```text
Read RULES.md, src/rules.js and src/scene.js. Write src/mechanics.js so the game follows every rule in RULES.md.
Check your work with `npm test` (Playwright tests of the controls and camera) and `npm run bots -- --seeds 1-50` (rule checks and seeded bot runs). Both must pass.
Change only src/mechanics.js. Keep it short and plain.
```
*File: `agent/prompt.txt`*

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

```bash
agent/run.sh
```

![Terminal output of agent/run.sh: 13 tool calls, the tests pass, 14 turns in 113 seconds for 0.0174 dollars](images/04-agent.png)

The second line of the report is the check that your own setup stayed out: 0 MCP servers, 0 plugins of your own (the 5 plugins listed are built into Claude Code), and the key came from `ANTHROPIC_API_KEY`. The tool list shows Bash, Edit and Read. Write is missing even though `run.sh` asks for it, so the agent wrote the file with Edit.

The run took 14 turns and 113 seconds and cost $0.0174. The agent read the rules, the scene and the tests, tried to write the file with a shell heredoc (Claude Code refused that command), then wrote it with Edit. It ran the bots and the Playwright tests before it stopped. Claude Code ran read-only commands such as `cat` and `grep` without them being on the allowed list. In the replay run the agent also tried to write debug files to `scripts/` and `/tmp`, and Claude Code refused both because they were not on the list. The full run is in `agent/log.jsonl`.

The file the agent wrote in this run is in the project folder at `game/src/mechanics.js`. It has the three functions the contract asks for. `setupMechanics` turns on gravity and adds the collisions, the spark and goal overlaps and the camera. `readControls` reads the keyboard and pad 1. `stepCourier` does the running, the jump buffer, coyote time and the fall limit.

Your agent will write different code. The replay of this tutorial ran the agent again and got a different file. That is expected. What matters is that the tests and the bots pass. Three things are worth checking in any version. Every number comes from `RULES` at the moment it is used. Coyote time and the jump buffer are counted down with `dt`. And the jump speed is `sqrt(2 * gravity * jumpHeight)`, as rule 6 says.

## Step 5: Drive the controls with Playwright

Run the tests again, now that `src/mechanics.js` exists.

```bash
npm test
```

```text

> test
> playwright test


Running 5 tests using 1 worker

  ✓  1 tests/controls.spec.js:25:1 › the courier lands and stands on the roof (1.1s)
  ✓  2 tests/controls.spec.js:30:1 › arrow keys and A/D run at top speed (2.9s)
Space: rose 115.0 px (rule 120)
w: rose 115.0 px (rule 120)
ArrowUp: rose 115.0 px (rule 120)
  ✓  3 tests/controls.spec.js:50:1 › Space, W and the up arrow jump about jumpHeight (3.6s)
gamepad A: rose 115.0 px (rule 120)
  ✓  4 tests/controls.spec.js:66:1 › gamepad stick and d-pad run, button A jumps (3.5s)
courier x 598, camera scrollX 162, courier 436 px from the left edge
  ✓  5 tests/controls.spec.js:90:1 › the camera starts at the left edge and follows the courier (3.4s)

  5 passed (15.4s)
```

All five passed. Every jump rose 115.0 px against a rule of 120 px. That gap is not a bug in the agent's code. This version lets Arcade Physics apply gravity, and Arcade steps 60 times a second and slows the body before it moves it. With a take-off speed of 600 px/s and gravity of 1500 px/s², that adds up to 115 px instead of the 120 px the formula gives. The agent's code in the replay applied gravity itself, after the physics step, and its jumps rose 125 px. Both are inside the room the checks allow: 10% in the tests and 6% in the bot rule check below.

The camera test saved this screenshot after 2.5 seconds of holding the right arrow on the flat test level. The camera has scrolled 162 px and the courier is 436 px from the left edge of the screen, inside the middle band the test asks for.

![Chrome screenshot of the flat test level: the courier with its lantern near the middle of the screen after the camera scrolled](images/05-tests.png)

### Play a whole level with the keyboard

The tests check each control on its own. `scripts/play.mjs` plays level 33 from start to end with the keyboard, the way a person would: it holds the right arrow and taps Space near each roof edge and each spark. It reads the state through `window.lantern` and presses keys through Playwright, so it goes through the same keyboard code a player does. The script is in the project folder at `game/scripts/play.mjs`.

```bash
node scripts/play.mjs 33
```

```text
Level 33: 11 roofs, 4 sparks, 4411 px wide
Screenshot shots/play.png taken in the air over spark 0
Run ended: goal at x 4353 after 19.6 s
Space presses: 14, camera scrollX at the end: 3611
```

The courier reached the lantern post at x 4353 after 19.6 seconds and 14 presses of Space. The camera had scrolled 3611 px by the end. The screenshot at the top of this tutorial was taken during this run.

## Step 6: Run seeded bots and read the results

The Playwright tests run in real time, so they are slow and their numbers wobble a little. The bots do the opposite. `src/botlab.js` stops Phaser's own loop and calls `game.headlessStep()` with exactly 1/60 of a second each time, with no drawing. Every run takes the same steps, so the same seed gives the same result on every machine, as fast as the computer can go.

The harness has three parts:

- **Rule checks.** Ten short runs on fixed test levels, one per rule: top speed, stopping, jump height, coyote time just inside and just outside the limit, the jump buffer just inside and outside, a spark hit, the goal and a fall.
- **Frame checks.** On every frame of every run, the harness checks rules that must always hold: never faster than `runSpeed`, never falling faster than `maxFallSpeed`, never inside a roof, and the run ends on the frame after the courier touches a spark or the goal.
- **Seeded bots.** For each seed, a runner bot tries to finish the level and a masher bot presses things at random. The runner's jump timing is off by a few frames, from 6 frames early to 3 frames late, the way a person's is. A late jump only works because of coyote time.

All three parts are in `game/src/botlab.js` in the project folder. `game/scripts/bots.mjs` (`npm run bots`) opens the page with `?bots`, runs everything, prints a summary and saves the results to `results/`. It also takes `--sweep` and `--set`, which Steps 7 and 8 use.

```bash
npm run bots -- --seeds 1-200
```

![Terminal output of the bot run: all ten rule checks pass, the runner bot reached the goal on 200 of 200 seeds, 0 frames broke a rule](images/07-bots.png)

Read it from the top:

- All ten rule checks passed. The courier reached 95% of top speed after 7 frames (the rule allows 9) and stopped 6 frames after the key was released (the rule allows 8).
- 400 runs took 5.5 seconds.
- The runner bot reached the goal on all 200 seeds. The masher bot fell 192 times, was hit by a spark 6 times and ran out of time twice. The masher is not meant to win. Its job is to reach odd states.
- 0 frames broke a rule, across all 400 runs.
- The table shows the first five seeds. The widest gap in level 1 is 140 px, and the runner finished it at frame 966.

### Same seed, same result

Run the exact same command again. The script compares the new results with the saved file.

```bash
npm run bots -- --seeds 1-200
```

![Terminal output of the second bot run: the same results hash 34d0cabe7c22b7e2 and the line Same as the last saved run: yes](images/08-bots-again.png)

Both runs print the hash `34d0cabe7c22b7e2`, and the script reports that all 400 runs match frame for frame. If they did not match, the game would depend on something other than the seed and the inputs, such as a clock or `Math.random()`, and the script would fail.

The hash belongs to this version of `mechanics.js`. When the agent writes different code, the hash changes, even when the summary counts look the same. In the replay of this tutorial, the agent's second version gave the hash `1b81e449ef293cf2` on both of its runs.

## Step 7: Choose the numbers from bot runs

A sweep runs the rule checks and the 200 seeds once for each value of one rule.

For the jump height, I first wrote 110 px. The sweep shows why it ended at 120:

```bash
npm run bots -- --sweep jumpHeight:90,100,110,120
```

![Terminal output of the jump height sweep: 90 px clears 192 of 200 seeds, 100 px 199, 110 and 120 px all 200](images/09-sweep-jump.png)

At 90 px the runner bot fails 8 seeds, and at 100 px it fails one. 110 px is the lowest value that passes all 200 seeds, so a level with a slightly wider gap or a slightly later jump would fail at 110. 120 px keeps one step of room. The replay's version of the code, whose jumps rise 125 px, already passed all 200 seeds at 100 px. Run the sweep on your own agent's code before you trust a number. The rule checks pass at every height, because they check that the code does what the number says, not that the number is a good one. Only the seeded runs answer that second question.

For coyote time:

```bash
npm run bots -- --sweep coyoteMs:0,50,100
```

![Terminal output of the coyote time sweep: 0 ms clears 1 of 200 seeds, 50 ms 40, 100 ms all 200](images/10-sweep-coyote.png)

With no coyote time the runner bot finished 1 level out of 200. Every level has ten jumps, and some of the runner's jumps come up to 3 frames (50 ms) after its back foot leaves the roof. At 50 ms it finished 40 levels (111 with the replay's version of the code). At 100 ms it finished all 200, so 100 ms is the lowest of the three values that passed.

Two level rules came from bot runs too, before these sweeps. The first lantern post was short enough that the runner bot sometimes jumped over it, so the post is now taller than a jump. And sparks used to sit in the middle of a roof, where a courier landing from a long jump could come down on top of one, so a spark now sits 200 px in from the start of a wide roof.

## Step 8: What a mistake looks like

Say someone wants tighter jumps and turns the jump buffer off by setting `jumpBufferMs` to 0. That should only remove the grace period before landing. Run the bots with that one change. This step expects exit code 1.

```bash
npm run bots -- --seeds 1-200 --set jumpBufferMs:0
```

![Terminal output of the bot run with jumpBufferMs 0: three rule checks fail, the runner bot reached the goal on 0 seeds, RESULT FAIL](images/11-mistake.png)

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


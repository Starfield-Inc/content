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

![Lantern Run in Chrome: three dark rooftops under a starry sky, an orange courier with a lantern at a brown door, and the words Lantern delivered! in the middle and under the game](images/04-win.png)

The rest of the tutorial builds it from an empty folder.

## Step 1: Write the game spec

Start with words, not code. The spec is short and exact: sizes, speeds, where each rooftop is, and what the player sees at each moment. Exact numbers matter here for two reasons. The agent cannot guess them wrong, and your test can use them. The test knows the gap after roof A starts at x 300, so it knows where to jump.

The last section is a test hook. The game keeps a small object on `window` that says where the courier is and whether the player has won. A game draws on a canvas, so a test cannot read "Lantern delivered!" from the pixels. It can read `window.lanternRun`, and it can read the status line under the game, which is plain HTML.

Create a folder, and save this as `game-spec.md`:

```markdown
# Lantern Run: first scene

A courier carries a lantern across rooftops at night and brings it to a door.

## Tech

- Phaser 3 with Vite, plain JavaScript. `index.html` loads `src/main.js` as a module.
- Do not change `package.json` and do not add packages.
- Draw everything with Phaser shapes. No image or sound files.

## Screen

- The game is 960 by 540 pixels, Arcade physics, gravity 1000 down.
- A dark blue night sky with a few small stars.
- Under the game, the page has a `<p id="status">` line. It says `Find the lantern.` at the start.

## Rooftops

Three flat rooftops, solid from their top down to the bottom of the screen:

| Roof | Left x | Right x | Top y |
|------|--------|---------|-------|
| A    | 0      | 300     | 440   |
| B    | 380    | 620     | 400   |
| C    | 700    | 960     | 440   |

## Courier

- A rectangle 24 wide and 40 tall. It starts standing on roof A with its center at x 60.
- Left and Right arrow keys move it at 220 pixels per second. With no arrow held it stops.
- Up arrow or Space jumps with speed 480, only when it stands on a roof.

## Lantern

- A small yellow light standing on roof B with its center at x 500.
- When the courier touches it, the courier carries it above its head.
- The status line then says `Bring the lantern to the door.`

## Door

- A door 30 wide and 50 tall standing on roof C with its center at x 900.
- When the courier touches the door while carrying the lantern, the player wins.
- On a win the courier stops, the text `Lantern delivered!` shows in the middle of the game, and the status line says `Lantern delivered!`.
- Touching the door without the lantern does nothing.

## Test hook

Keep `window.lanternRun` up to date on every frame, so a browser test can read the game:

```js
window.lanternRun = {
  state: "playing", // "won" after a win
  player: { x: 60, y: 420, onGround: true }, // center of the courier
  hasLantern: false,
};
```

## Falling

- If the courier falls below the bottom of the screen, put it back on roof A with its center at x 60.
- If it was carrying the lantern, the lantern goes back to its place on roof B.
- Count the falls. `window.lanternRun.falls` starts at 0 and goes up by 1 on each fall.
- After a fall the status line says `Falls: 1` (with the real count), until the courier picks up the lantern.
```
*File: `game-spec.md`*

Everything is drawn with shapes, so the project has no image or sound files to license.

## Step 2: Create the project with npm

The project needs three packages: Phaser for the game, Vite to serve it to the browser, and Playwright to test it. Vite's starter template adds demo files this game does not need, so this project starts from a plain `package.json` instead. The `dev` script fixes the port, so the tests always know where the game is.

```bash
npm init -y
npm pkg set type=module scripts.dev='vite --host 127.0.0.1 --port 5141 --strictPort'
npm install --save-exact phaser@3.90.0 vite@8.4.1 @playwright/test@1.65.2
npm ls --depth=0
```

![Terminal output of npm install and npm ls showing @playwright/test 1.65.2, phaser 3.90.0 and vite 8.4.1](images/01-scaffold.png)

`npm install` added 20 packages. Phaser 3.90.0 is the last Phaser 3 release on npm. The `latest` tag on npm now points at Phaser 4, so if you leave out the version you get Phaser 4. This series stays on Phaser 3.

Playwright needs to know how to start the game and which browser to use. `channel: "chrome"` uses the Google Chrome you already have, so you do not need `npx playwright install`. The `webServer` block starts `npm run dev` before the tests and stops it after.

```javascript
import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests",
  timeout: 30_000,
  workers: 1,
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:5141",
    channel: "chrome",
    viewport: { width: 1000, height: 640 },
  },
  webServer: {
    command: "npm run dev",
    url: "http://127.0.0.1:5141",
    reuseExistingServer: false,
    timeout: 30_000,
  },
});
```
*File: `playwright.config.js`*

## Step 3: Write the tests before the game

Write two tests now, before there is a game. They are the definition of "it works".

`tests/start.spec.js` opens the page, waits for the game to publish its state, and checks that the courier stands on roof A at x 60 and the status line says `Find the lantern.`. Then it saves a screenshot.

```javascript
import { test, expect } from "@playwright/test";

test("the first scene loads with the courier on roof A", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => window.lanternRun?.state === "playing");
  await page.waitForTimeout(500);

  const game = await page.evaluate(() => window.lanternRun);
  console.log("game state:", JSON.stringify(game));
  expect(game.player.onGround).toBe(true);
  expect(Math.abs(game.player.x - 60)).toBeLessThan(5);
  expect(game.hasLantern).toBe(false);
  await expect(page.locator("#status")).toHaveText("Find the lantern.");

  const canvas = page.locator("canvas");
  await expect(canvas).toHaveAttribute("width", "960");
  await page.screenshot({ path: "shots/start.png" });
  console.log("saved shots/start.png");
});
```
*File: `tests/start.spec.js`*

`tests/win.spec.js` plays the game. It holds the right arrow and reads `window.lanternRun` every 30 milliseconds. When the courier stands on a roof and is in the last 50 pixels before a gap, it presses Space. It does not know anything about the agent's code. It only knows the spec.

```javascript
import { test, expect } from "@playwright/test";

const JUMP_FROM = [[250, 300], [570, 620]];

test("a player who runs and jumps delivers the lantern", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => window.lanternRun?.state === "playing");

  await page.keyboard.down("ArrowRight");
  const started = Date.now();
  let game;
  while (Date.now() - started < 15_000) {
    game = await page.evaluate(() => window.lanternRun);
    if (game.state === "won") break;
    const { x, onGround } = game.player;
    if (onGround && JUMP_FROM.some(([from, to]) => x >= from && x < to)) {
      console.log(`jump at x ${Math.round(x)}`);
      await page.keyboard.down("Space");
      await page.waitForTimeout(120);
      await page.keyboard.up("Space");
    }
    await page.waitForTimeout(30);
  }
  await page.keyboard.up("ArrowRight");

  console.log(`after ${((Date.now() - started) / 1000).toFixed(1)} s:`, JSON.stringify(game));
  expect(game.hasLantern).toBe(true);
  expect(game.state).toBe("won");
  await expect(page.locator("#status")).toHaveText("Lantern delivered!");
  await page.screenshot({ path: "shots/win.png" });
  console.log("saved shots/win.png");
});
```
*File: `tests/win.spec.js`*

## Step 4: Let Claude Code build the first scene

The prompt is four lines. It points at the spec, names the files to write, and tells the agent to run the tests and fix the game, not the tests, if one fails. Save it as `prompts/build.txt`:

```text
Build the game described in game-spec.md. Build only what the spec asks for.
Write index.html and the files in src/.
When you are done, run: npx playwright test tests/start.spec.js tests/win.spec.js
If a test fails, fix the game, not the test, and run the tests again.
```
*File: `prompts/build.txt`*

`scripts/agent.sh` runs Claude Code headless with that prompt. Read the flags before you run it, because each one is a choice:

- `-p` runs one prompt with no chat window and exits.
- `--bare` and `CLAUDE_CONFIG_DIR` keep your own Claude Code setup out of the run: no `CLAUDE.md`, hooks, plugins or saved login. The run uses only `ANTHROPIC_API_KEY`. Anyone who runs the script gets the same agent.
- `--tools` and `--allowedTools` limit what the agent can do. It can read and edit files in the folder. The only command it may run without asking is `npx playwright test`. Anything else is refused, because there is nobody there to approve it.
- `--max-budget-usd 1` stops the run if it costs more than one dollar.
- `--output-format stream-json` saves every step the agent takes to `agent-logs/`.

```bash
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
```
*File: `scripts/agent.sh`*

The log is a file of JSON lines. `scripts/agent-summary.mjs` prints the parts you want to see: which setup the run loaded, each tool call, the test results the agent saw, the cost that Claude Code reported, and the agent's own last message.

```
import { readFileSync } from "node:fs";

const events = readFileSync(process.argv[2], "utf8").trim().split("\n").map((line) => JSON.parse(line));

const init = events.find((e) => e.type === "system" && e.subtype === "init");
const ownPlugins = init.plugins.filter((p) => !p.source.endsWith("@builtin"));
console.log(`Claude Code ${init.claude_code_version}, model ${init.model}, key from ${init.apiKeySource}`);
console.log(`tools: ${init.tools.join(", ")}`);
console.log(`MCP servers: ${init.mcp_servers.length}, plugins that are not built in: ${ownPlugins.length}`);
console.log("");

for (const e of events) {
  if (e.type === "assistant") {
    for (const part of e.message.content) {
      if (part.type !== "tool_use") continue;
      const input = part.input;
      const target = (input.file_path ?? input.command ?? "").replace(process.cwd() + "/", "");
      const firstLine = target.split("\n")[0];
      const short = firstLine.length > 90 || firstLine !== target ? `${firstLine.slice(0, 90)} ...` : firstLine;
      console.log(`${part.name.padEnd(5)} ${short}`);
    }
  }
  if (e.type === "user" && Array.isArray(e.message?.content)) {
    for (const part of e.message.content) {
      if (part.type !== "tool_result") continue;
      const text = typeof part.content === "string" ? part.content : part.content.map((c) => c.text ?? "").join("");
      if (part.is_error) console.log(`      -> not allowed or failed: ${text.split("\n")[0].slice(0, 80)}`);
      const counts = text.match(/^\s*\d+ (passed|failed).*$/gm);
      if (counts) console.log(`      -> ${counts.map((c) => c.trim()).join(", ")}`);
    }
  }
}

const result = events.find((e) => e.type === "result");
console.log("");
console.log(`result: ${result.subtype}, turns: ${result.num_turns}, time: ${(result.duration_ms / 1000).toFixed(0)} s`);
console.log(`cost reported by Claude Code: $${result.total_cost_usd.toFixed(4)}`);
console.log("");
console.log(result.result);
if (result.subtype !== "success") process.exit(1);
```
*File: `scripts/agent-summary.mjs`*

Put your key in the terminal (copy `.env.example` to `.env` and fill it in), then run the agent:

```
ANTHROPIC_API_KEY=
```
*File: `.env.example`*

```bash
set -a; source .env; set +a
```

Never paste a real key into code, a screenshot or a chat.

```bash
sh scripts/agent.sh build prompts/build.txt
```

![Terminal output of the agent run: the setup line, the tool calls, two passed tests, 11 turns in 87 seconds and a cost of 0.0113 dollars](images/02-agent-build.png)

Read the log from the top. The third line says the run had 0 MCP servers and 0 plugins that are not built in, so nothing from a personal setup was loaded. Then the agent read the spec and the tests. It tried twice to write all the files in one shell command, and Claude Code refused both, because only `npx playwright test` was allowed. `--bare` mode gives the agent three tools, Bash, Edit and Read, and no separate tool for new files, so it created empty files with `printf` and filled them with Edit. It ran the two tests, saw 2 passed, and looked at the win screenshot. The run took 11 turns and 87 seconds. Claude Code reported a cost of $0.0113.

The last message says "I wrote `index.html` and three files in `src/`", then lists two: `src/main.js` and `src/FirstScene.js`. That is why you check files and tests, not the summary.

This is the page the agent wrote:

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Lantern Run</title>
    <style>
      body {
        margin: 0;
        padding-top: 16px;
        background: #05070d;
        color: #e6e9f0;
        font-family: sans-serif;
        display: flex;
        flex-direction: column;
        align-items: center;
      }
    </style>
  </head>
  <body>
    <div id="game"></div>
    <p id="status">Find the lantern.</p>
    <script type="module" src="/src/main.js"></script>
  </body>
</html>
```
*File: `index.html`*

## Step 5: Open the game in Chrome

Run the first test yourself. Do not count the agent's test run. Yours is the one that counts.

```bash
npx playwright test tests/start.spec.js
```

```text

Running 1 test using 1 worker

game state: {"state":"playing","player":{"x":60,"y":420,"onGround":true},"hasLantern":false}
saved shots/start.png
  ✓  1 tests/start.spec.js:3:1 › the first scene loads with the courier on roof A (1.8s)

  1 passed (3.7s)
```

![Lantern Run in Chrome before any key is pressed: the orange courier on the left roof, the lantern on the higher middle roof, the door on the right roof, and Find the lantern. under the game](images/03-start.png)

The courier is at x 60 and y 420, standing on roof A. That is the center of a 40-pixel courier on a roof whose top is at y 440, as the spec says. To play it yourself, run `npm run dev` and open `http://127.0.0.1:5141/`.

## Step 6: Let Playwright play to the door

```bash
npx playwright test tests/win.spec.js
```

```text

Running 1 test using 1 worker

jump at x 251
jump at x 573
after 3.8 s: {"state":"won","player":{"x":873.9999999999975,"y":420,"onGround":true},"hasLantern":true}
saved shots/win.png
  ✓  1 tests/win.spec.js:5:1 › a player who runs and jumps delivers the lantern (4.9s)

  1 passed (6.7s)
```

The bot jumped at x 251 and at x 573, picked up the lantern on the way, and reached the door after 3.8 seconds. The state says `"won"` and `hasLantern` is `true`. The screenshot at the top of this article is from this run.

## Step 7: Add a rule and watch the test catch it

Now change the spec. Falling into a gap should send the courier back to the start and count the fall. Add this section to the end of `game-spec.md`:

```markdown

## Falling

- If the courier falls below the bottom of the screen, put it back on roof A with its center at x 60.
- If it was carrying the lantern, the lantern goes back to its place on roof B.
- Count the falls. `window.lanternRun.falls` starts at 0 and goes up by 1 on each fall.
- After a fall the status line says `Falls: 1` (with the real count), until the courier picks up the lantern.
```
*File: `later/falling.md`*

And write its test as `tests/falls.spec.js`. It walks off roof A without jumping, waits a second and a half, and checks the fall count, the position and the status line.

```javascript
import { test, expect } from "@playwright/test";

test("falling into the first gap sends the courier back to the start", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => window.lanternRun?.state === "playing");

  await page.keyboard.down("ArrowRight");
  await page.waitForFunction(() => window.lanternRun.player.x > 320);
  await page.keyboard.up("ArrowRight");
  console.log("walked off roof A without jumping");

  await page.waitForTimeout(1500);
  const game = await page.evaluate(() => window.lanternRun);
  console.log("game state:", JSON.stringify(game));
  await page.screenshot({ path: "shots/falls.png" });
  console.log("saved shots/falls.png");

  expect(game.falls).toBe(1);
  expect(Math.abs(game.player.x - 60)).toBeLessThan(5);
  await expect(page.locator("#status")).toHaveText("Falls: 1");
});
```
*File: `later/falls.spec.js`*

In this project the two pieces wait in a `later/` folder, so the runs can add them at this point. If you type along, paste them in by hand instead.

```bash
cat later/falling.md >> game-spec.md
cp later/falls.spec.js tests/
tail -n 7 game-spec.md
ls tests
```

![Terminal output: the Falling section at the end of game-spec.md and the three test files](images/05-add-rule.png)

Run the new test before you change anything. It should fail, and it does:

```bash
npx playwright test tests/falls.spec.js
```

```text

Running 1 test using 1 worker

walked off roof A without jumping
game state: {"state":"playing","player":{"x":327.6666666666667,"y":1634.1666666666667,"onGround":false},"hasLantern":false}
saved shots/falls.png
  ✘  1 tests/falls.spec.js:3:1 › falling into the first gap sends the courier back to the start (3.8s)


  1) tests/falls.spec.js:3:1 › falling into the first gap sends the courier back to the start ──────

    Error: expect(received).toBe(expected) // Object.is equality

    Expected: 1
    Received: undefined

      16 |   console.log("saved shots/falls.png");
      17 |
    > 18 |   expect(game.falls).toBe(1);
         |                      ^
      19 |   expect(Math.abs(game.player.x - 60)).toBeLessThan(5);
      20 |   await expect(page.locator("#status")).toHaveText("Falls: 1");
      21 | });
        at ./tests/falls.spec.js:18:22

    Error Context: test-results/falls-falling-into-the-fir-12e91-e-courier-back-to-the-start/error-context.md

  1 failed
    tests/falls.spec.js:3:1 › falling into the first gap sends the courier back to the start ───────
```

![Lantern Run in Chrome after the courier fell: the courier is gone from the screen and the status line still says Find the lantern.](images/06-falls-fails.png)

This is what a missing feature looks like. The state shows `y` at about 1634: the courier is far below the screen and still falling. There is no `falls` field at all, so the test reports `Expected: 1` and `Received: undefined`. The screenshot shows the empty rooftops. If you see this, the test is doing its job. A test that passed here would be the bug.

## Step 8: Ask Claude Code to add the rule

The second prompt names the new section and tells the agent to keep the rest of the spec working, then run every test:

```text
game-spec.md has a new section, "Falling". The game does not do it yet.
Change the game so it does, and keep everything else in the spec working.
When you are done, run: npx playwright test
If a test fails, fix the game, not the test, and run the tests again.
```
*File: `prompts/falls.txt`*

```bash
sh scripts/agent.sh falls prompts/falls.txt
```

![Terminal output of the second agent run: four edits to src/FirstScene.js, three passed tests, 9 turns in 42 seconds and a cost of 0.0044 dollars](images/07-agent-falls.png)

The agent edited `src/FirstScene.js` four times and ran all three tests, which passed. One Python command was refused on the way, for the same reason as before. The run took 9 turns and 42 seconds, and Claude Code reported $0.0044. The two runs together cost $0.0157.

The agent's last message names a gap: no test covers a fall while the courier carries the lantern. That is true. The spec asks for it, and only the code covers it. It is a good next test to write.

This is the scene after both runs. Your agent's file will look different.

```javascript
import Phaser from "phaser";

const WIDTH = 960;
const HEIGHT = 540;
const WALK_SPEED = 220;
const JUMP_SPEED = 480;
const COURIER_W = 24;
const COURIER_H = 40;
const LANTERN_SIZE = 16;

// Roofs: left x, right x, top y. Solid from the top down to the bottom of the screen.
const ROOFS = [
  { left: 0, right: 300, top: 440 },
  { left: 380, right: 620, top: 400 },
  { left: 700, right: 960, top: 440 },
];

const STARS = [
  [40, 50], [120, 130], [210, 40], [330, 110], [430, 60], [520, 150],
  [610, 40], [700, 110], [790, 70], [880, 150], [930, 30], [260, 200],
  [560, 230], [840, 240], [160, 280],
];

// Box overlap test. Each box is { x, y, w, h } with x and y at its center.
function overlaps(a, b) {
  return (
    Math.abs(a.x - b.x) < (a.w + b.w) / 2 &&
    Math.abs(a.y - b.y) < (a.h + b.h) / 2
  );
}

export default class FirstScene extends Phaser.Scene {
  constructor() {
    super("FirstScene");
  }

  create() {
    this.state = "playing";
    this.hasLantern = false;
    this.falls = 0;
    this.statusEl = document.getElementById("status");

    // Night sky with a few small stars.
    this.add.rectangle(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, 0x0b1a33);
    for (const [x, y] of STARS) {
      this.add.circle(x, y, 1.5, 0xffffff, 0.8);
    }

    // Rooftops: static bodies from their top down to the bottom of the screen.
    const roofBodies = ROOFS.map((roof) => {
      const w = roof.right - roof.left;
      const h = HEIGHT - roof.top;
      const rect = this.add.rectangle(roof.left + w / 2, roof.top + h / 2, w, h, 0x2a2f3a);
      this.physics.add.existing(rect, true);
      return rect;
    });

    // Courier: stands on roof A with its center at x 60.
    this.player = this.add.rectangle(60, ROOFS[0].top - COURIER_H / 2, COURIER_W, COURIER_H, 0xffb347);
    this.physics.add.existing(this.player);
    this.physics.add.collider(this.player, roofBodies);

    // Lantern: small yellow light standing on roof B with its center at x 500.
    this.lantern = this.add.container(500, ROOFS[1].top - LANTERN_SIZE / 2);
    this.lantern.add([
      this.add.circle(0, 0, 14, 0xffe066, 0.25),
      this.add.circle(0, 0, 7, 0xffe066),
    ]);

    // Door: 30 wide and 50 tall, standing on roof C with its center at x 900.
    this.door = { x: 900, y: ROOFS[2].top - 25, w: 30, h: 50 };
    this.add.rectangle(this.door.x, this.door.y, this.door.w, this.door.h, 0x6b3e1e);
    this.add.circle(this.door.x + 8, this.door.y + 2, 2, 0xffd966);

    this.cursors = this.input.keyboard.createCursorKeys();
    this.spaceKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);

    this.publish();
  }

  update() {
    if (this.state === "playing" && this.player.y > HEIGHT) {
      this.fall();
    }

    const body = this.player.body;
    const onGround = body.blocked.down || body.touching.down;

    if (this.state === "playing") {
      if (this.cursors.left.isDown) {
        body.setVelocityX(-WALK_SPEED);
      } else if (this.cursors.right.isDown) {
        body.setVelocityX(WALK_SPEED);
      } else {
        body.setVelocityX(0);
      }

      const jumpPressed =
        Phaser.Input.Keyboard.JustDown(this.cursors.up) ||
        Phaser.Input.Keyboard.JustDown(this.spaceKey);
      if (jumpPressed && onGround) {
        body.setVelocityY(-JUMP_SPEED);
      }

      const courier = { x: this.player.x, y: this.player.y, w: COURIER_W, h: COURIER_H };

      if (!this.hasLantern) {
        const lanternBox = { x: this.lantern.x, y: this.lantern.y, w: LANTERN_SIZE, h: LANTERN_SIZE };
        if (overlaps(courier, lanternBox)) {
          this.hasLantern = true;
          this.statusEl.textContent = "Bring the lantern to the door.";
        }
      }

      if (this.hasLantern) {
        // The courier carries the lantern above its head.
        this.lantern.setPosition(this.player.x, this.player.y - COURIER_H / 2 - 10);

        if (overlaps(courier, this.door)) {
          this.win();
        }
      }
    } else {
      body.setVelocityX(0);
    }

    this.publish(onGround);
  }

  // The courier fell below the screen: back to roof A, count the fall, and put the lantern back on roof B.
  fall() {
    this.falls += 1;
    this.player.body.reset(60, ROOFS[0].top - COURIER_H / 2);
    if (this.hasLantern) {
      this.hasLantern = false;
      this.lantern.setPosition(500, ROOFS[1].top - LANTERN_SIZE / 2);
    }
    this.statusEl.textContent = `Falls: ${this.falls}`;
  }

  win() {
    this.state = "won";
    this.player.body.setVelocity(0, 0);
    this.statusEl.textContent = "Lantern delivered!";
    this.add
      .text(WIDTH / 2, HEIGHT / 2, "Lantern delivered!", {
        fontFamily: "sans-serif",
        fontSize: "48px",
        color: "#ffe066",
        stroke: "#000000",
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setDepth(10);
  }

  publish(onGround) {
    const body = this.player.body;
    const grounded = onGround ?? (body.blocked.down || body.touching.down);
    window.lanternRun = {
      state: this.state,
      player: { x: this.player.x, y: this.player.y, onGround: !!grounded },
      hasLantern: this.hasLantern,
      falls: this.falls,
    };
  }
}
```
*File: `src/FirstScene.js`*

`fall()` uses Phaser's `body.reset(x, y)`, which moves the body and clears its speed in one call. The test checks the result, not this choice.

## Step 9: Run every test again

```bash
npx playwright test
```

```text

Running 3 tests using 1 worker

walked off roof A without jumping
game state: {"state":"playing","player":{"x":60,"y":420,"onGround":true},"hasLantern":false,"falls":1}
saved shots/falls.png
  ✓  1 tests/falls.spec.js:3:1 › falling into the first gap sends the courier back to the start (3.9s)
game state: {"state":"playing","player":{"x":60,"y":420,"onGround":true},"hasLantern":false,"falls":0}
saved shots/start.png
  ✓  2 tests/start.spec.js:3:1 › the first scene loads with the courier on roof A (1.2s)
jump at x 251
jump at x 577
after 3.8 s: {"state":"won","player":{"x":877.6666666666641,"y":420,"onGround":true},"hasLantern":true,"falls":0}
saved shots/win.png
  ✓  3 tests/win.spec.js:5:1 › a player who runs and jumps delivers the lantern (4.8s)

  3 passed (11.4s)
```

![Lantern Run in Chrome after a fall: the courier back on the left roof and Falls: 1 under the game](images/08-all-tests.png)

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


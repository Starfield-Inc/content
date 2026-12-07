---
title: "Run AI inside your browser game: generated levels and talking NPCs"
seo_title: "AI NPCs and Generated Levels in a Browser Game"
meta_description: "AI hackathon game guide: generate levels and give NPCs dialogue with a small model that runs in the player's browser."
---

# Run AI inside your browser game: generated levels and talking NPCs

You add a language model to a small Phaser platformer. The model runs in the player's browser. It draws each level as a text map, a validator checks that the map can be finished, and a seeded generator takes over when it cannot. The same model gives a voice to Wren, a lamplighter who answers the player in character, with a guard that stops her from going off script.

**Time:** about 90 minutes, plus the model downloads. **Level:** advanced. **You need:** Node.js 20.19 or newer (Vite 8 requires it), Google Chrome, a computer with a GPU that Chrome can use through WebGPU, and some JavaScript. A Phaser game helps (part 1 of this series, or your own), but this tutorial gives you a starter scene. **Tested:** 3 December 2026 on an Apple M5 laptop with 16 GB of memory, macOS, Node 20.20.2, Google Chrome 158.0.8127.89, Phaser 3.90.0, Transformers.js (`@huggingface/transformers`) 4.3.2, WebLLM (`@mlc-ai/web-llm`) 0.2.89, Vite 8.4.1 and Playwright 1.65.2. Phaser 4 is the current npm release. This series stays on Phaser 3, so the version is pinned.

**Project files:** the game, the prompts and the scripts are in [tutorials/game-ai-levels-npcs](https://github.com/Starfield-Inc/content/tree/main/tutorials/game-ai-levels-npcs) in the Starfield Labs content repository on GitHub. This tutorial names each file by its path in that folder.

Using AI inside the game is one of the things judges look at in an AI hackathon. Running the model in the player's browser means nobody needs a key or pays for a call while they play. This tutorial is part of a series for [the Starfield Labs AI game hackathon](https://starfieldlabs.ai/ai-hackathons/ultimate-ai-game-hackathon).

Model replies and timings differ between machines and between runs. Your numbers will not match the ones below. The shape of the output will.

## Why this matters

A game that calls a hosted model needs a server, a key and a budget, and it stops when any of them fails during judging. A model in the browser has none of those problems. It has others. The player downloads hundreds of megabytes the first time, small models make mistakes that a large hosted model would not, and you cannot trust their output. This tutorial measures those costs on a laptop and builds the checks that make a small model safe to put in front of a player.

## See it running first

This level was drawn by the model from the theme "fog over the canal". The validator found a path from the start to the lantern post, and a test bot followed that path in Chrome until the game said "Lantern delivered".

![Lantern Run in Chrome: a night-time rooftop level drawn by the model, with Wren on the left and a "Lantern delivered" message](images/09-level-ai.png)

The rest of the tutorial builds this from an empty folder.

## Where can the model run?

The Starfield Labs AI game hackathon page lists several ways to put AI inside a game. They split by where the model runs:

| Option | Where it runs | Needs | In this tutorial |
| --- | --- | --- | --- |
| Transformers.js | Player's browser, WebGPU or CPU (WebAssembly) | Nothing but the download | Run |
| WebLLM | Player's browser, WebGPU only | A GPU that Chrome can use | Run |
| OpenRouter | A hosted API | An account, a key and a server to hide the key | Not run |
| Cloudflare Workers AI | Cloudflare's servers | A Cloudflare account and a Worker | Not run |
| llama.cpp | Native code inside a game engine | An engine build | Out of scope |

Pick a hosted option such as OpenRouter or Cloudflare Workers AI when the model you need is too large for a laptop, or when players use phones that cannot run it. You then also run a small server that holds the key, and you pay per call. They were not run here, because they need accounts that this tutorial does not set up. llama.cpp is for native engines, not a browser game.

This tutorial runs both browser options and lets measurements decide.

## Step 1: Set up the project

Start from the project folder on GitHub (the link is under the time and level at the top). `package.json` pins exact versions of Phaser, Transformers.js, WebLLM, Vite and Playwright, so you install what was tested. Its `build` and `preview` scripts run Vite, and `preview` serves the game on port 5143.

{{cmd:01-install}}

{{shot:01-install|Terminal output of npm install listing Transformers.js 4.3.2, WebLLM 0.2.89, Phaser 3.90.0, Playwright 1.65.2 and Vite 8.4.1}}

The Playwright scripts in this project open your installed Google Chrome. If you do not have Chrome, run `npx playwright install chromium` and remove `channel: "chrome"` from `scripts/browser.mjs`. That path was not tested.

`vite.config.js` builds two pages: the game (`index.html`) and a small bench page for measuring models (`bench.html`). It sets the worker format to `es`, because the model worker loads its library with a dynamic import.

## Step 2: Describe a level as a text map

A level is 8 lines of 32 characters. `#` is a roof block, `.` is air, `S` is where the courier starts and `E` is the lantern post the courier must reach. Text is something a language model can write, and it is something your code can check.

`src/level.js` holds everything about levels, with no browser code, so Node can run it:

- `extractMap` finds the map lines in a reply, because models add fences and chatter.
- `fitMap` fixes only the shape. Models miscount characters, so it cuts or pads each row to 32 and keeps 8 rows. An `S` or `E` floating in the air drops down until it lands, like the courier would.
- `validateLevel` decides whether the level can be finished. It runs a breadth-first search over every cell the courier can stand on. From each one it tries walking, falling off an edge and jumping, with jump limits a little shorter than the game's real physics.
- `fallbackLevel` builds a level from a seed. The same seed always gives the same level, and the gaps and heights are chosen inside the jump limits.

{{file:src/level.js}}

Run the checks with no model and no browser. `scripts/check-levels.mjs` tests the starter level, the same level with one roof removed, and the fallback generator on 1000 seeds.

{{cmd:02-levels}}

{{shot:02-levels|Terminal output: the starter level can be finished in 9 stops, the level with the middle roof removed has no way from S to E, and 1000 of 1000 fallback seeds can be finished}}

Removing one roof leaves a gap too wide to jump, and the validator says so: 7 cells reachable, no way to `E`. All 1000 fallback seeds can be finished, which is what lets the fallback stand in for the model.

## Step 3: The starter scene

If you built part 1 of this series, you can put the level loading and Wren into your own scene. If not, use the complete scene in `src/main.js`, loaded by `index.html`. It draws a level from a text map, the courier, Wren, a lantern post and a talk box under the game. The game runs the model in a Web Worker so the scene keeps drawing while the model works. 32 columns of 30 pixels fill the 960 pixel canvas, so a whole level is on screen. The page's query string picks the level: `level=starter`, `level=seed&seed=7`, or `level=ai&theme=...`, and `npc` loads the model and shows Wren's talk box.

`window.lantern` in `src/main.js` is only there so the test scripts can read what the game did. The game does not need it.

Build it:

{{cmd:03-build}}

{{shot:03-build|Terminal output of npm run build listing the game, the worker, Transformers.js, WebLLM and a 26.9 MB WebAssembly file}}

The 26,861 kB `.wasm` file is the ONNX Runtime that Transformers.js uses. Vite copied it into the build, so your site serves it and the player's browser does not fetch it from another site. The game script is 1,204 kB. Phaser's own minified file is about 1.2 MB, so most of that is Phaser.

### Play the starter level

`scripts/play.mjs` opens the game in Chrome with Playwright, using the Chrome settings in `scripts/browser.mjs`. When there is no conversation to have, it hands the level to `scripts/bot.mjs`, which presses the arrow keys and Space to follow the validator's path one stop at a time. If the bot reaches the lantern post, the game's physics can do every move the validator allowed.

These scripts need the built game served on port 5143. Run `npm run preview` in another terminal first. When this tutorial was tested, `scripts/with-server.sh` did that around each command.

{{cmd:04-starter}}

{{shot:04-starter|Chrome screenshot of the starter level after the bot finished it, with the message Lantern delivered}}

The log says `bot following the validator's path: delivered`. While building this, the bot also finished the fallback levels for seeds 1 to 12 and every model level it was given. The first bot let go of the arrow key as soon as the courier's middle crossed into the target column. Half its body still hung over the roof edge, so it landed on the wrong roof. The bot now lets go a little early, so the whole body ends up over the target.

## Step 4: Pick the model from measurements

### Check that Chrome has WebGPU

WebLLM needs WebGPU. Transformers.js can use WebGPU or fall back to the CPU through WebAssembly. Check first. `scripts/gpu-check.mjs` opens the bench page in Chrome and asks for a WebGPU adapter.

{{cmd:05-webgpu}}

{{shot:05-webgpu|Terminal output: Google Chrome 158.0.8127.89 headless has a WebGPU adapter, apple metal-3, with shader-f16}}

Chrome 158 found the laptop's GPU even in headless mode, which the test scripts use. On a computer where this prints `no GPU adapter`, WebLLM cannot run, and the game falls back to Transformers.js on the CPU (`src/model.js` below). That path was not tested on such a computer.

### What a mistake looks like: the wrong model repo

Transformers.js loads ONNX files. Many model pages on Hugging Face hold only the original weights. If you copy the name from the original page, the load fails. `scripts/try-model.mjs` loads one Transformers.js model in Chrome, from the repo name and dtype you pass, and asks it to say hello.

{{cmd:06-wrong-repo}}

{{shot:06-wrong-repo|Terminal output: could not load Qwen/Qwen2.5-0.5B-Instruct because onnx/model_q4f16.onnx could not be located}}

The error names the file it looked for: `onnx/model_q4f16.onnx`. The fix is the converted copy, `onnx-community/Qwen2.5-0.5B-Instruct`, which has an `onnx/` folder. WebLLM has the same rule with its own format: use the `-MLC` builds from its model list.

### Run the game's real prompts on each candidate

The model runs in a worker. One file serves both libraries, so the bench and the game call the same code.

{{file:src/ai-worker.js}}

`src/ai-client.js` wraps the worker in promises. `startModel` returns `ready`, which settles when the model has loaded, and `chat`, which posts one request and resolves with the reply text, time and token count.

The level prompt gives the model two example maps and asks for a new one for a theme. Sampling is on (temperature 0.7), with a seed, so each attempt differs but a run can be repeated.

{{file:src/prompts.js}}

`bench.html`, with its script `src/bench.js`, loads one model in Chrome and runs a list of prompts on it. `scripts/bench.mjs` drives that page: it runs ten level themes and three questions for Wren on each candidate. It counts a level as playable only if `validateLevel` passes after `fitMap`. Download sizes come from the model files on Hugging Face, and the licence comes from the model page, or from the base model's page when a converted copy leaves it empty.

{{cmd:07-bench}}

{{shot:07-bench|Terminal output of bench.mjs: a summary of seven candidates with download size, load time, reply time and playable levels, their licences, and each model's replies as Wren}}

How to read this:

- **Levels.** Only the two WebLLM runs drew playable levels, 2 of 10 each. Every Transformers.js candidate got 0 of 10 in this run. Most of their maps had no `S` at all.
- **Wren.** Candidate 7, Qwen2.5-1.5B on WebLLM, answered as Wren in about one second: "The bell tower is past the chimney row." Candidate 5, the 0.5B model on WebLLM, called the player Wren. Candidate 1, SmolLM2-360M, spoke as the courier ("I'll be careful, Wren"). Candidate 4, the 0.5B model on the CPU, took 11.2 to 12.0 seconds per reply and repeated the system prompt back.
- **q4f16 broke Qwen in Transformers.js.** Candidate 2 looped ("up any other up any other"). Candidate 3 is the same model with `q4` weights, and it gave short, sensible replies. In the first tries, Qwen2.5-1.5B in `q4f16` replied only with `!` characters (`notes/first-tries.log`, try 4).
- **Too big for this laptop.** Candidate 6, Qwen2.5-1.5B in `q4` on Transformers.js, failed with `std::bad_alloc` after its 1797 MB download.
- **Load times here are from the browser cache.** A new player also downloads the files. Step 5 measures that.

The game uses candidate 7, Qwen2.5-1.5B-Instruct on WebLLM: 880 MB, playable levels, and the most consistent Wren. Candidate 5 is a fair choice if the download matters more than Wren's lines: 290 MB with the same level score. With Transformers.js, the game uses candidate 3. Its levels fail and fall back to the seed generator, but Wren works. All seven candidates are Apache 2.0 according to their model pages.

The summary only counts levels. Every verdict is saved to `bench-details.txt`. For candidate 7, four of the eight failures were an `S` or `E` not standing on a roof, two were `no way from S to E`, and two maps had no `S` or no `E`.

### What failed first

`notes/first-tries.log` keeps the raw output of the first tries. Three of them changed the design:

- With one example map and greedy decoding, Qwen2.5-1.5B on WebLLM gave back the example map, character for character, for two of three themes. The validator passed them, because the example can be finished. Now there are two examples, sampling with a seed, and a `copiesExample` check.
- The small models looped until the token limit: SmolLM2 repeated `#......` for 400 tokens, and Qwen2.5-0.5B wrote "A bridge concept" again and again. The model replies in Step 6 are 26 to 65 tokens, so replies now stop at 160 tokens.
- Many first replies failed on shape alone, such as a row 27 or 33 characters wide (tries 2 and 3). `fitMap` now fixes the shape, which is cheap and safe. Whether the level can be finished is still the validator's job.

### Choose the model in code

{{file:src/model.js}}

`pickModel` uses WebLLM when Chrome has a GPU adapter and Transformers.js on the CPU when it does not. A query parameter such as `?engine=transformers.js` forces one.

## Step 5: What a new player waits for

The bench loaded models from the browser cache. A player who opens your game for the first time has an empty cache. This step starts Chrome with a new, empty profile, loads the game with Wren, says hello, and then deletes the profile.

{{cmd:08-cold-start}}

{{shot:08-cold-start|Chrome screenshot after the first load with an empty cache: Wren answers Good evening, traveler}}

The game was ready after 334.9 seconds. In the replay of this tutorial the same step took 197.6 seconds. Almost all of it was the 880 MB download: the same model loads from the cache in 1.5 seconds. The download speed depends on the player's connection. The log also lists every other site the page contacted: `huggingface.co` (36 requests) and `us.aws.cdn.hf.co` (30) for the model files, and `raw.githubusercontent.com` (1). WebLLM's model list points there for the model's compiled WebGPU library, a `.wasm` file. On later loads, the log says `requests to other sites: none`.

For a game jam build, show a loading screen with progress (`state.progress` in `src/main.js` holds the library's progress text), and let the player start on the starter level while the model downloads.

## Step 6: Generate a level, validate it, fall back

`makeLevel` in `src/main.js` asks the model up to three times, with seeds 8, 9 and 10 when the page has `seed=7`. Each reply goes through `extractMap`, `fitMap`, `copiesExample` and `validateLevel`. The first reply that passes becomes the level. If none passes, `fallbackLevel(7)` does.

A theme where the first attempt passed:

{{cmd:09-level-ai}}

{{shot:09-level-ai|Chrome screenshot: the level drawn by the model for fog over the canal, finished by the bot}}

Attempt 1 took 1981 ms and 37 tokens, and the validator said it can be finished. The bot then played it to the lantern post. The map has odd shapes, such as a block hanging off the side of a tall roof. They are allowed, because the only rule is that the level can be finished.

A theme where all three attempts failed:

{{cmd:10-level-fallback}}

{{out:10-level-fallback}}

{{shot:10-level-fallback|Chrome screenshot: the fallback level for seed 7, with the reason in the top corner, finished by the bot}}

The log shows each attempt and why it failed: `S is not standing on a roof`, then `has 0 S, needs 1` twice. The player gets fallback seed 7 instead, about 6.6 seconds of model time later, and the top corner says why. The bot finished it.

With seeds, the same theme gives the same three attempts on this setup. Both runs of this tutorial produced the same attempt verdicts. Transformers.js has no seed for sampling in this setup, so its levels change between runs.

## Step 7: An NPC who answers in character

Wren's prompt (`WREN` in `src/prompts.js`) says who she is, what she knows, and that she knows nothing outside the city. Replies are limited to 48 tokens, and the game keeps the last three exchanges as history. Type into the box under the game and press Enter.

{{cmd:11-npc}}

{{shot:11-npc|Chrome screenshot: the player asks what to watch out for, and Wren warns about gulls that steal shiny things}}

Replies took 1030 ms and 582 ms. Wren used facts from her prompt: the chimney row and the gulls. She also said "Go left, towards the east roofs", which mixes up left and east. A 1.5B model will mix up details like this. Keep the facts you give her few and short.

## Step 8: Keep replies short and in character

A prompt alone does not keep a small model in character. `guardReply` in `src/prompts.js` checks every reply before Wren says it:

1. It keeps at most two sentences and 180 characters.
2. It refuses a reply with code characters or words such as `python`, `function` or `assistant`. The first version had only words, and SmolLM2 answered `def add_numbers(a, b): return a + b` (`notes/first-tries.log`, try 4).
3. It refuses a reply that does not mention anything from Wren's world: roofs, gulls, the bell tower, the lantern and so on.

A refused reply is replaced with an in-character line, so the player never sees the model step out of the game.

{{cmd:12-npc-guard}}

{{out:12-npc-guard}}

{{shot:12-npc-guard|Chrome screenshot: the player asks for the capital of France, and Wren says to ask about the roofs, the gulls or the bell tower}}

The model wrote the Python function when asked, and answered "The capital of France is Paris." The first check caught the code. The second check caught Paris: the log says `no word from Wren's world`. The word check is crude. It would also refuse a good in-character line that uses none of the listed words, which is why the list includes common words such as "night", "light" and "careful". If the guard fires often, widen the list or the prompt, and do not show the raw reply.

## Step 9: The same NPC on Transformers.js

The game also runs on Transformers.js. This matters for players whose browser cannot run WebLLM. Here it is on WebGPU with the 0.5B model in `q4`:

{{cmd:13-npc-transformers}}

{{shot:13-npc-transformers|Chrome screenshot: Wren on Transformers.js warns about gulls on the east side}}

It loaded in 9570 ms from the cache. The first reply, "To the west.", passed the guard but is not what Wren knows. The second used the gulls from her prompt. That is the quality the bench predicted for candidate 3: usable for short lines, wrong more often.

## Troubleshooting

- **`Could not locate file: ".../onnx/model_q4f16.onnx"`.** The repo has no ONNX files for Transformers.js. Use the `onnx-community` copy, or another repo with an `onnx/` folder.
- **Wren replies with loops, `!!!!` or nonsense on Transformers.js.** Try `dtype: "q4"` instead of `"q4f16"`. That fixed Qwen2.5-0.5B here.
- **`Can't create a session ... std::bad_alloc`.** The model is too large for the browser's memory. Use a smaller model or a smaller dtype.
- **Every model level falls back.** Look at the attempt lines in the browser console. If they say `has 0 S` or `S is not standing on a roof`, the model is not following the format. A larger model or a third example in the prompt may help. Short replies that stop early often mean the token limit is too low.
- **The courier cannot type into the talk box, or jumps while you type.** Phaser captures keys such as Space and A by default. `addKeys(..., false)` turns that off, and `update()` ignores keys while the box has focus.
- **The test bot lands on the wrong roof.** It must keep the whole body inside the target column, not just its middle. Increase the margin in `scripts/bot.mjs`.
- **The first load takes minutes.** That is the model download. It happens once per browser profile.

## Frequently asked questions

**Can a language model run in the browser?**

Yes. In this tutorial Qwen2.5-1.5B-Instruct ran in Chrome through WebLLM on the laptop's GPU and answered Wren's questions in about one second each. The cost is the download: 880 MB and 334.9 seconds on the first load in this test. Transformers.js also ran, on WebGPU and on the CPU, with smaller models.

**How do I stop an NPC from going off script?**

Use a short prompt with the facts the character knows, a low token limit, and a check on every reply before the player sees it. Here the check cut replies to two sentences, refused code characters, and refused replies that mentioned nothing from the game world. It caught a Python function and "The capital of France is Paris."

**What if the generated level cannot be finished?**

Check every level with code before the player sees it. Here a reachability search over the text map decided, the game tried the model three times, and then used a seeded generator whose levels can always be finished. A test bot then played the levels in Chrome.

## What to try next

- Show a loading screen with the download progress, and start the player on the starter level while the model downloads.
- Let the model write only the theme and a few roof heights, and have code draw the map. That should fail less often than a whole map. It was not tested here.
- Give Wren a short memory of what the player has done in the level, such as falls and time taken, and see if her lines stay in character.

## How this tutorial was tested

- Date: 3 December 2026, on an Apple M5 laptop with 16 GB of memory, macOS, with other builds running at the same time. Node 20.20.2, Google Chrome 158.0.8127.89 (installed Chrome, opened by Playwright 1.65.2 in headless mode), Phaser 3.90.0, Transformers.js 4.3.2, WebLLM 0.2.89, Vite 8.4.1.
- The code in this article is copied from the project files by a script. The output comes from saved logs of real runs. No mocks: every model reply came from a model running in Chrome.
- Every step was run from a clean state, then replayed in an empty copy of the folder with a fresh `npm install` and build. The replay reused the downloaded models in the browser cache, copied from the first run, so only the cold-start step downloaded a model again. Timings differed between the two runs: for example, the cold start took 334.9 seconds in the first run and 197.6 seconds in the replay. WebLLM's seeded level attempts gave the same verdicts and the same token counts in both runs, and Wren's WebLLM replies were the same text. The replay's evidence is kept in `evidence-replay/`.
- The game screenshots are real Chrome screenshots taken by Playwright while the game ran. The terminal images are rendered from the saved output of each run. They are not captures of a terminal window.
- The first tries that failed are kept, raw, in `notes/first-tries.log`.
- Not run: OpenRouter and Cloudflare Workers AI (they need accounts that were not set up), llama.cpp (native engines, out of scope), Chrome in a visible window (a quick check before the runs found the same GPU adapter, but it is not in the saved evidence), the game's CPU path through `pickModel` on a machine without WebGPU (the CPU model was measured in the bench only), other browsers, Windows, Linux, phones, Phaser 4, `npm run dev`, a person playing with a keyboard or gamepad (the bot played instead), and download times on other connections.

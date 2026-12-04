# Lantern Run: generated levels and a talking NPC

TT-043. A small Phaser 3 platformer where a language model running in the player's browser draws the level as a text map and voices Wren, the lamplighter. A validator checks every generated level, and a seeded generator takes over when the model's level cannot be finished. No API key and no server-side model.

| File | What it does |
| --- | --- |
| `package.json` | Pinned versions of Phaser, Transformers.js, WebLLM, Vite and Playwright |
| `index.html`, `src/main.js` | The game: draws a level from a text map, the courier, Wren and the talk box |
| `src/level.js` | Text map format, `extractMap`, `fitMap`, `validateLevel` (reachability search), `fallbackLevel` (seeded) |
| `src/prompts.js` | The level prompt, Wren's prompt and the reply guard |
| `src/model.js` | Which model the game loads: WebLLM with WebGPU, Transformers.js otherwise |
| `src/ai-worker.js`, `src/ai-client.js` | Runs Transformers.js or WebLLM in a Web Worker |
| `bench.html`, `src/bench.js` | A page that runs the game's prompts on one model |
| `scripts/bench.mjs` | Compares the candidate models in Chrome |
| `scripts/play.mjs` | Opens the game in Chrome, talks to Wren, saves a screenshot |
| `scripts/check-levels.mjs` | Runs the validator and fallback generator in Node |
| `scripts/gpu-check.mjs` | Checks that Chrome has WebGPU |
| `scripts/try-model.mjs` | Loads one Transformers.js model and asks it one line |
| `scripts/with-server.sh` | Serves the built game on port 5143 around a command |
| `steps.json` | The tutorial steps, run by the tutorial-build runner |
| `notes/first-tries.log` | Raw output of the first tries that failed |
| `article.src.md`, `article.md`, `images/` | The tutorial source and the built tutorial |

Generated and ignored: `dist/`, `evidence/` (clean run), `evidence-replay/` (replay), `shots/`, `bench-details.txt`, `.cache/` (Chrome profile with the downloaded models, several GB).

## Run it

```bash
npm install
npx playwright install chromium   # only if you do not have Google Chrome
npm run build
npm run preview                    # then open http://127.0.0.1:5143/
```

URL options: `?level=starter` (hand-made), `?level=ai&theme=windy%20rooftops&seed=7` (model level, fallback seed 7), `&npc` to load the model for Wren on the starter level.

Models are downloaded by the browser on first use and kept in its cache. The scripts use a Chrome profile in `.cache/chrome-profile`, so the models are downloaded once.

# Game art, voices and music with open AI models (TT-044)

Sprites and textures from FLUX.2 [klein] 4B, NPC voice lines from Kokoro-82M, a music loop from ACE-Step 1.5, sound effects synthesised with the Web Audio API, and a licence log for every asset. A small Lantern Run scene in Phaser 3 loads all of it.

Tested on an Apple Silicon Mac with 16 GB of memory. FLUX.2 runs through mflux (MLX). ACE-Step runs in its own environment, because it pins older `transformers` than mflux needs.

| File | What it is |
|---|---|
| `scripts/check_models.py` | Reads each model's licence, revision, download size and commercial-use lines from Hugging Face, saves `asset-log/models.json` |
| `scripts/asset_log.py` | `log_asset()` for the generators; run it to print and check the log and write `asset-log/ASSET_LOG.md` |
| `scripts/make_sprites.py` | FLUX.2 [klein] 4B (4-bit) sprites and textures, magenta key cut-out; `--naive` shows the transparent-background mistake |
| `scripts/make_voices.py` | Kokoro voice lines and `voice/lines.json` for subtitles |
| `scripts/make_music.py` | ACE-Step 1.5 turbo music, cut to whole bars and blended at the seam |
| `game/src/sfx.js` | Sound effect recipes for the Web Audio API |
| `game/src/main.js` | The Lantern Run scene: loads the assets, logs every sound it plays |
| `game/sfx.html`, `game/src/sfx-lab.js` | A page that renders each effect and draws its waveform |
| `game/scripts/play.mjs` | Playwright with Chrome: `sprites`, `sfx` and `scene` modes |
| `asset-log/` | `models.json`, `assets.json` and the rendered `ASSET_LOG.md` |
| `steps.json` | The steps the runner replays |
| `article.src.md`, `article.md` | The tutorial |

Run (Python 3.11, Node 20.19 or newer, `uv`, Google Chrome):

    uv venv --python 3.11 && source .venv/bin/activate
    uv pip install -r requirements.txt
    git clone https://github.com/ACE-Step/ACE-Step-1.5.git tools/ACE-Step-1.5
    git -C tools/ACE-Step-1.5 checkout ca1e85fe9430179831e6bc6be790c332190a3866
    (cd tools/ACE-Step-1.5 && uv sync --python 3.11)
    (cd game && npm install)
    python scripts/check_models.py
    python scripts/make_sprites.py
    python scripts/make_voices.py
    tools/ACE-Step-1.5/.venv/bin/python scripts/make_music.py
    cd game && node scripts/play.mjs sprites
    npm run build && node scripts/play.mjs sfx && node scripts/play.mjs scene
    cd .. && python scripts/asset_log.py

To play it yourself: `cd game && npm run dev`, then open http://127.0.0.1:5144/ (arrows to run and jump).

Model weights download to the Hugging Face cache (`~/.cache/huggingface`) on first use: about 4.6 GB for FLUX.2 [klein] 4B 4-bit, 0.4 GB for Kokoro and 6.3 GB for the three ACE-Step parts used here.

`steps.json`, `evidence/` (clean run) and `evidence-replay/` (empty-folder replay) are the test record. `uv` is used for both Python environments because ACE-Step needs it and because it downloads packages in parallel.

---
title: "Make Game Art, Voices and Music with Open AI Models"
seo_title: "Game Art, Voices and Music with Open AI Models"
meta_description: "AI hackathon game guide: make sprites, voice lines and music with open models, and log the licence of every asset."
---

# Make game art, voices and music with open AI models

You make the sprites, NPC voice lines and music loop for a small Phaser game with open models on your own computer, synthesise the sound effects in the browser, keep a licence log for every file, and check it all in Chrome with Playwright.

**Time:** about 90 minutes, most of it downloads. **Level:** intermediate. **You need:** an Apple Silicon Mac with 16 GB of memory, Python 3.11, `uv`, Node.js 20.19 or newer, Google Chrome, about 11 GB of free disk for model weights plus room for two Python environments with PyTorch. No account, key or payment. **Tested:** 3 December 2026 on macOS 26.6.2 (Apple M5, 16 GB) with Python 3.11.15, uv 0.12.5, mflux 0.24.0, MLX 0.32.5, Kokoro 0.9.4, ACE-Step 1.5 at commit `ca1e85f`, PyTorch 2.15.0 and 2.10.0, Node 20.20.2, Phaser 3.90.0, Vite 8.4.1, Playwright 1.65.2 and Google Chrome 158. Model versions and pinned packages change fast. Check them again before you start.

**Project files:** the scripts, the game scene and the asset log are in [tutorials/game-art-voice-music](https://github.com/Starfield-Inc/content/tree/main/tutorials/game-art-voice-music) in the Starfield Labs content repository on GitHub. Model weights are not in the repository. They download on first use.

An AI hackathon game needs art and sound, and open models let you make them on your own computer. Keep a note of the model and licence for every asset before you ship. This is part 4 of a series built around one small game, Lantern Run, for [the Starfield Labs AI game hackathon](https://starfieldlabs.ai/ai-hackathons/ultimate-ai-game-hackathon). Every part stands on its own. If you built part 1, copy the files from `game/public/assets/` and the sound code from `game/src/sfx.js` into your own game.

Model outputs depend on the seed, the prompt and the model version. With the same versions and seeds your files should look and sound close to the ones here, but they may not match exactly.

## Why this matters

Placeholder boxes and silence make a demo feel unfinished. Open models can fill that gap in an afternoon, with no account and no bill. The catch is that each model has its own licence and its own limits on a laptop. This tutorial picks one model per job, measures what it costs in time and memory on a 16 GB Mac, and writes down where every file came from, so you can answer "can we ship this?" before a judge asks.

## See it running first

This is the finished Lantern Run scene in Chrome. The skyline, the roof tiles, the courier and the lantern were made by FLUX.2 [klein] 4B. The music loop from ACE-Step 1.5 is playing, the lamplighter's line from Kokoro is playing with a subtitle, and the jump and landing sounds come from the Web Audio API. Playwright played the scene and took this screenshot.

![Lantern Run in Chrome: a pixel art night skyline with lit windows, dark slate rooftops, a hooded courier running right toward a brass lantern, the label music night-loop.wav (loop) and a subtitle from the lamplighter](images/11-scene.png)

A screenshot cannot play sound. The proof that the sounds played is in the page's own log, in the last steps. The rest of the tutorial builds it from scratch.

## The plan: one model per job

| Job | Model | Runs on | Licence |
|---|---|---|---|
| Sprites and textures | FLUX.2 [klein] 4B, 4-bit MLX copy | mflux (MLX) | Apache 2.0 |
| Voice lines | Kokoro-82M v1.0 | PyTorch on the CPU | Apache 2.0 |
| Music loop | ACE-Step 1.5 turbo, without its language model | MLX and PyTorch | MIT |
| Sound effects | none, Web Audio API code | the browser | your own code |

Why these:

- **Images.** The event page names FLUX.2 and Z-Image. The licence check in Step 2 reads their sizes from Hugging Face: the full Z-Image-Turbo repository is 32.9 GB and the official FLUX.2 [klein] 4B repository is 23.7 GB, too much to download and hold next to other work on a 16 GB laptop. The 4-bit MLX copy of FLUX.2 [klein] 4B is 4.6 GB, and it ran in about 3 GB of memory (Step 3). The [klein] 9B models are under a non-commercial licence, so this tutorial does not use them.
- **Voices.** Kokoro has 82 million parameters, so it runs on the CPU in about a second per line. Qwen3-TTS is the other open option on the event list. It was not run for this tutorial.
- **Music.** ACE-Step 1.5 ships a 2B turbo model, a text encoder, a VAE and a 1.7B language model that writes song plans. For an instrumental loop you can skip the language model and download 6.3 GB of the 10.1 GB repository.
- **Sound effects.** Short game sounds are a few lines of code each. No model, no file, no licence question.

Hosted services on the event list, such as ElevenLabs and Inworld for voices, Stable Audio and Lyria for music, and Meshy and Tripo for 3D models, need an account or payment. They are options for your game, but they were not run here.

## Step 1: Install the tools

The image and voice models share one Python environment. ACE-Step pins an older `transformers` than mflux needs, so it gets its own environment inside its own folder. Both are made with `uv`, which ACE-Step needs anyway.

```text
mflux==0.24.0
kokoro==0.9.4
soundfile>=0.13.1
pillow>=11.0
numpy>=2.0
en_core_web_sm @ https://github.com/explosion/spacy-models/releases/download/en_core_web_sm-3.8.0/en_core_web_sm-3.8.0-py3-none-any.whl
```
*File: `requirements.txt`*

The last line is the small English spaCy model. Kokoro's text front end (misaki) downloads it with pip the first time it runs if it is missing. Listing it here makes the install happen at install time instead of in the middle of your first voice line.

```bash
uv venv --python 3.11 && source .venv/bin/activate && uv pip install -r requirements.txt
```

![Terminal output of uv pip install: mflux 0.24.0, mlx 0.32.5, kokoro 0.9.4, torch 2.15.0, spaCy 3.8.18 and the English model](images/01-python.png)

Now ACE-Step 1.5. The commit is pinned, because the project changes often.

```bash
git clone https://github.com/ACE-Step/ACE-Step-1.5.git tools/ACE-Step-1.5
git -C tools/ACE-Step-1.5 checkout ca1e85fe9430179831e6bc6be790c332190a3866
cd tools/ACE-Step-1.5 && uv sync --python 3.11
```

![Terminal output: acestep ok, torch 2.10.0, MPS available True](images/02-ace-install.png)

The game uses Phaser 3, Vite and Playwright. Playwright drives your installed Google Chrome, so it does not download a browser.

```json
{
  "name": "lantern-run-assets",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite --host 127.0.0.1 --port 5144 --strictPort",
    "build": "vite build",
    "preview": "vite preview --host 127.0.0.1 --port 5144 --strictPort"
  },
  "dependencies": {
    "phaser": "3.90.0"
  },
  "devDependencies": {
    "playwright": "1.65.2",
    "vite": "8.4.1"
  }
}
```
*File: `game/package.json`*

```bash
cd game && npm install
```

![Terminal output of npm install listing phaser 3.90.0, playwright 1.65.2 and vite 8.4.1](images/03-node.png)

## Step 2: Start the asset log

Write down the licence before you make the first file, not after the game is done. `check_models.py` reads each model's licence and current revision from its Hugging Face page, and prints every line of the model card that mentions commercial use, so you read the model maker's own words.

```python
"""Read each model's licence and current revision from its Hugging Face page and save them.

The licence comes from the model card's metadata. The lines of the card that mention
commercial use are printed so you can read them yourself before you ship.
"""
import json
import re
import urllib.request
from datetime import date

from asset_log import LOG_DIR, MODELS

CHECK = {
    "flux2-klein-4b": {"name": "FLUX.2 [klein] 4B (4-bit MLX)", "repo": "mlx-community/flux2-klein-4b-4bit",
                       "base": "black-forest-labs/FLUX.2-klein-4B"},
    "kokoro": {"name": "Kokoro-82M v1.0", "repo": "hexgrad/Kokoro-82M"},
    "ace-step": {"name": "ACE-Step 1.5 turbo", "repo": "ACE-Music/Ace-Step1.5",
                 "parts": ["acestep-v15-turbo/", "vae/", "Qwen3-Embedding-0.6B/"]},
}
# Read for the size and licence only: the other image model on the event list.
CONSIDERED = ["Tongyi-MAI/Z-Image-Turbo"]


def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": "lantern-run-asset-log"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read().decode("utf-8", "replace")


def short(text, limit=170):
    return text if len(text) <= limit else text[:limit].rsplit(" ", 1)[0] + " ..."


def gb(files, parts=None):
    """Total size in GB, or the size of the listed folders out of the total."""
    total = sum(files.values()) / 1e9
    if not parts:
        return f"{total:.1f} GB"
    used = sum(size for name, size in files.items() if name.startswith(tuple(parts))) / 1e9
    return f"{used:.1f} GB of {total:.1f} GB ({', '.join(p.rstrip('/') for p in parts)})"


def card(repo):
    meta = json.loads(get(f"https://huggingface.co/api/models/{repo}?blobs=true"))
    readme = get(f"https://huggingface.co/{repo}/raw/main/README.md")
    commercial = [short(re.sub(r"[^\x20-\x7E]|\*\*", "", line).strip(" >*-"))
                  for line in readme.splitlines() if "commercial" in line.lower()]
    return {"licence": meta.get("cardData", {}).get("license", "not stated"),
            "revision": meta["sha"], "updated": meta["lastModified"][:10],
            "files": {f["rfilename"]: f.get("size") or 0 for f in meta["siblings"]},
            "page": f"https://huggingface.co/{repo}", "commercial_lines": commercial}


models = {}
for key, m in CHECK.items():
    info = {**m, **card(m["repo"]), "checked": date.today().isoformat()}
    if "base" in m:
        info["base_model"] = card(m["base"])
    models[key] = info
    print(f"{m['name']}\n  page:     {info['page']}\n  licence:  {info['licence']}"
          f"\n  revision: {info['revision'][:10]} (updated {info['updated']})\n  download: {gb(info['files'], m.get('parts'))}")
    for line in info["commercial_lines"][:3]:
        print(f"  card says: {line}")
    if "base" in m:
        b = info["base_model"]
        print(f"  based on: {b['page']}\n  base licence: {b['licence']}, full-size download {gb(b['files'])}")
        for line in b["commercial_lines"][:3]:
            print(f"  base card says: {line}")
    print()

for repo in CONSIDERED:
    c = card(repo)
    print(f"Not used: {repo}, licence {c['licence']}, full-size download {gb(c['files'])}\n")

for info in models.values():
    info.pop("files")
    info.get("base_model", {}).pop("files", None)
LOG_DIR.mkdir(exist_ok=True)
MODELS.write_text(json.dumps(models, indent=2) + "\n")
print(f"saved {len(models)} models to asset-log/models.json")
```
*File: `scripts/check_models.py`*

```bash
python scripts/check_models.py
```

![Terminal output: FLUX.2 klein 4B 4-bit, Apache 2.0, 4.6 GB, based on the official Apache 2.0 repository of 23.7 GB; Kokoro-82M, Apache 2.0; ACE-Step 1.5, MIT, 6.3 of 10.1 GB; Z-Image-Turbo not used, 32.9 GB; with the card lines about commercial use](images/04-licences.png)

What the cards say, in their own words:

- **FLUX.2 [klein] 4B:** "Open weights available for commercial use under the Apache 2.0 license." The 4-bit copy used here is a conversion by the mlx-community organisation, also tagged Apache 2.0. The card also lists out-of-scope uses and recommends content filters.
- **Kokoro-82M:** "This is an Apache-licensed model, and Kokoro has been deployed in numerous projects and commercial APIs."
- **ACE-Step 1.5:** "You can strictly use the generated music for commercial ..." (the script shortens long lines; open the card for the full sentence).

A licence covers the model. None of these cards says who owns the copyright in what you make with it, and that depends on where you live. If you plan to sell the game, ask someone who knows the law where you are. This tutorial is not legal advice.

The log itself is one small module. Every generator calls `log_asset()` with the file, the model, the revision, the prompt and the settings. Running a generator twice replaces the entry instead of adding a second one.

```python
"""The asset log: one entry per file the game ships, with the model, licence, source and date.

Generators call log_asset(). Run this file to print the log as a table and check that every
file in game/public/assets has an entry and that no entry points at a missing or changed file.
"""
import hashlib
import json
import sys
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LOG_DIR = ROOT / "asset-log"
MODELS = LOG_DIR / "models.json"
ENTRIES = LOG_DIR / "assets.json"
TABLE = LOG_DIR / "ASSET_LOG.md"
SHIPPED = ROOT / "game" / "public" / "assets"
NOT_ASSETS = {"lines.json"}

# Sound effects are code, not files, so they are logged by name with the file that makes them.
CODE_ASSETS = [
    {"file": "sfx: jump, pickup, land, fall", "kind": "sound effect", "model": "none (Web Audio API code)",
     "revision": "-", "licence": "your own code", "source": "game/src/sfx.js", "prompt": "-"},
]


def sha256(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def load_models():
    if not MODELS.exists():
        raise SystemExit("asset-log/models.json is missing: run scripts/check_models.py first")
    return json.loads(MODELS.read_text())


def log_asset(path, kind, model_key, revision, prompt, settings, seconds):
    """Add or replace the entry for one file, so running a generator twice keeps one entry."""
    model = load_models()[model_key]
    rel = Path(path).resolve().relative_to(SHIPPED).as_posix()
    entries = [e for e in json.loads(ENTRIES.read_text()) if e["file"] != rel] if ENTRIES.exists() else []
    entries.append({
        "file": rel, "kind": kind, "model": model["name"], "repo": model["repo"], "revision": revision,
        "licence": model["licence"], "source": model["page"], "prompt": prompt, "settings": settings,
        "made": date.today().isoformat(), "seconds": round(seconds, 1), "sha256": sha256(path)[:16],
    })
    entries.sort(key=lambda e: e["file"])
    ENTRIES.write_text(json.dumps(entries, indent=2) + "\n")


def check():
    entries = json.loads(ENTRIES.read_text()) if ENTRIES.exists() else []
    logged = {e["file"]: e for e in entries}
    shipped = sorted(p.relative_to(SHIPPED).as_posix() for p in SHIPPED.rglob("*")
                     if p.is_file() and p.name not in NOT_ASSETS)
    problems = [f"not in the log: {f}" for f in shipped if f not in logged]
    for f, e in logged.items():
        p = SHIPPED / f
        if not p.exists():
            problems.append(f"logged but missing: {f}")
        elif sha256(p)[:16] != e["sha256"]:
            problems.append(f"changed since it was logged: {f}")

    rows = ["| File | Kind | Model | Revision | Licence | Source | Made | Prompt or text |",
            "|---|---|---|---|---|---|---|---|"]
    for e in entries + CODE_ASSETS:
        rows.append(f"| {e['file']} | {e['kind']} | {e['model']} | {e['revision'][:10]} | {e['licence']} | "
                    f"{e['source']} | {e.get('made', '-')} | {e['prompt']} |")
    TABLE.write_text("# Asset log\n\n" + "\n".join(rows) + "\n")
    for e in entries + CODE_ASSETS:
        print(f"{e['file']:<30} {e['kind']:<13} {e['model']:<30} {e['revision'][:10]:<10} {e['licence']:<13} {e.get('made', '-')}")
    print(f"\nshipped files: {len(shipped)}, logged files: {len(logged)}, problems: {len(problems)}")
    for p in problems:
        print("PROBLEM", p)
    print(f"wrote {TABLE.relative_to(ROOT)}")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(check())
```
*File: `scripts/asset_log.py`*

## Step 3: Make sprites and textures

### What a mistake looks like: asking for a transparent background

A game sprite needs a transparent background. The obvious prompt is "transparent background". Try it:

```bash
python scripts/make_sprites.py --naive
```

![Terminal output: 512x512 RGB image, 0% transparent pixels, top-left pixel 233 233 233, and the message that the model painted a background](images/05-sprite-mistake.png)

The script exits with code 1 on purpose. The image is RGB, so it has no alpha channel at all, and 0% of its pixels are transparent. An image model makes colours, not transparency. Here it painted a light grey checkerboard, the pattern image editors use to show transparency. You can see it on the left in the next screenshot.

### The fix: a flat colour you can cut out

Ask for a flat magenta background, a colour that is not in the character, then cut it out. `cut_out()` takes the median colour of the border as the key, makes every pixel near it transparent, also removes pinkish shadows and edges, trims the empty space and scales the sprite down.

```python
"""Make the Lantern Run sprites and textures with FLUX.2 [klein] 4B (4-bit, MLX) and log each file.

  python scripts/make_sprites.py            make every sprite in SPRITES
  python scripts/make_sprites.py --naive    ask for a "transparent background" and check the result
"""
import re
import subprocess
import sys
import time
from pathlib import Path

import numpy as np
from huggingface_hub import snapshot_download
from PIL import Image

from asset_log import ROOT, SHIPPED, log_asset

REPO = "mlx-community/flux2-klein-4b-4bit"
RAW = ROOT / "assets" / "raw"
OUT = SHIPPED / "sprites"
KEY = "on a plain flat magenta background"
STYLE = "2D pixel art game sprite, side view, clean outline, centered"

# cut: key out the magenta background and trim, so the sprite has a transparent edge.
SPRITES = [
    {"name": "courier", "w": 512, "h": 512, "seed": 11, "cut": True, "height_px": 192,
     "prompt": f"{STYLE}, a night courier in a dark hooded coat running to the right, holding a small glowing lantern, full body, {KEY}"},
    {"name": "lantern", "w": 512, "h": 512, "seed": 7, "cut": True, "height_px": 112,
     "prompt": f"{STYLE}, a small brass oil lantern with a warm orange glow, game pickup item, {KEY}"},
    {"name": "rooftop", "w": 512, "h": 512, "seed": 3, "cut": False,
     "prompt": "seamless tileable game texture, dark slate roof tiles at night, flat, even lighting, pixel art"},
    {"name": "skyline", "w": 768, "h": 432, "seed": 5, "cut": False,
     "prompt": "2D pixel art game background, night city skyline silhouette, small lit windows, deep blue sky with stars, no text"},
]
NAIVE = {"name": "courier-naive", "w": 512, "h": 512, "seed": 11,
         "prompt": f"{STYLE}, a night courier in a dark hooded coat holding a small glowing lantern, full body, transparent background"}


def generate(s):
    """Run the mflux command line once and return the raw PNG path, seconds and peak memory it printed."""
    RAW.mkdir(parents=True, exist_ok=True)
    out = RAW / f"{s['name']}.png"
    cmd = [str(Path(sys.executable).parent / "mflux-generate-flux2"), "--model", REPO, "--base-model", "flux2-klein-4b", "--prompt", s["prompt"], "--steps", "4",
           "--width", str(s["w"]), "--height", str(s["h"]), "--seed", str(s["seed"]), "--output", str(out)]
    start = time.perf_counter()
    run = subprocess.run(cmd, capture_output=True, text=True)
    seconds = time.perf_counter() - start
    if run.returncode != 0:
        sys.exit(f"mflux failed for {s['name']}:\n{run.stderr[-2000:]}")
    peak = re.search(r"Peak MLX memory: ([0-9.]+ GB)", run.stdout + run.stderr)
    return out, seconds, peak.group(1) if peak else "not printed"


def transparent_share(img):
    rgba = np.asarray(img.convert("RGBA"))
    return float((rgba[..., 3] == 0).mean())


def cut_out(raw, height_px):
    """Make the background colour transparent, trim the empty edge and scale down."""
    rgb = np.asarray(Image.open(raw).convert("RGB")).astype(int)
    border = np.concatenate([rgb[0], rgb[-1], rgb[:, 0], rgb[:, -1]])
    key = np.median(border, axis=0)
    dist = np.abs(rgb - key).sum(axis=2)
    # Also drop pink shadows and edges: pixels where red and blue both beat green by a wide margin.
    magenta = np.minimum(rgb[..., 0], rgb[..., 2]) - rgb[..., 1] > 60
    alpha = np.where((dist < 120) | magenta, 0, 255).astype(np.uint8)
    img = Image.fromarray(np.dstack([rgb.astype(np.uint8), alpha]), "RGBA")
    img = img.crop(img.getbbox())
    w = round(img.width * height_px / img.height)
    return img.resize((w, height_px), Image.LANCZOS), key


revision = Path(snapshot_download(REPO, allow_patterns=["*.json"])).name

if "--naive" in sys.argv:
    raw, seconds, peak = generate(NAIVE)
    img = Image.open(raw)
    corner = img.convert("RGB").getpixel((4, 4))
    share = transparent_share(img)
    print(f"{raw.relative_to(ROOT)}: {img.width}x{img.height}, mode {img.mode}, made in {seconds:.1f} s")
    print(f"transparent pixels: {share:.0%}, top-left pixel colour: {corner}")
    if share == 0:
        sys.exit('No transparent pixels. The model painted a background, it cannot write an alpha channel. '
                 'Ask for a flat colour and cut it out instead.')
    sys.exit(0)

OUT.mkdir(parents=True, exist_ok=True)
for s in SPRITES:
    raw, seconds, peak = generate(s)
    path = OUT / f"{s['name']}.png"
    if s["cut"]:
        img, key = cut_out(raw, s["height_px"])
        note = f"key colour {tuple(int(v) for v in key)}, {transparent_share(img):.0%} transparent"
    else:
        img, note = Image.open(raw).convert("RGB"), "used as is"
    img.save(path)
    print(f"{s['name']:<8} {s['w']}x{s['h']}, 4 steps, seed {s['seed']}: {seconds:5.1f} s, peak memory {peak}"
          f" -> {path.relative_to(ROOT)} {img.width}x{img.height} ({note})")
    log_asset(path, "sprite" if s["cut"] else "texture", "flux2-klein-4b", revision, s["prompt"],
              f"{s['w']}x{s['h']}, steps=4, seed={s['seed']}", seconds)
print(f"made {len(SPRITES)} images")
```
*File: `scripts/make_sprites.py`*

The script calls the `mflux-generate-flux2` command once per image. Each call loads the model again, which keeps the memory low between images. FLUX.2 [klein] is distilled for 4 steps. 512 by 512 pixels is enough for a sprite that ends up 192 pixels tall.

```bash
python scripts/make_sprites.py
```

![Terminal output: four images, 18 to 21 seconds each, peak memory 3.02 to 3.08 GB, courier 146x192 and 46 percent transparent, lantern 72x112 and 23 percent transparent](images/06-sprites.png)

Each image took 17.9 to 21.3 seconds, model loading included, and the peak MLX memory was 3.02 GB for the 512 by 512 images and 3.08 GB for the 768 by 432 skyline. The key colours it found, (252, 11, 140) and (255, 16, 189), are not pure magenta, which is why the script samples the border instead of assuming (255, 0, 255).

Look at the results on a checkerboard. Any background the cut missed shows up as a solid patch.

```bash
node scripts/play.mjs sprites
```

![Chrome screenshot on a grey checkerboard: the transparent-background attempt with its painted checkerboard, the cut-out courier and lantern, the rooftop tile texture and the night skyline](images/07-sprite-view.png)

The first image is the mistake from above: its "transparency" is painted. The courier and lantern have real transparent edges. The lantern keeps a thin pink rim where its glow blended with the background. For a hackathon that is fine. For a finished game, touch it up or pick a key colour further from the object's own colours.

## Step 4: Make the voice lines

Kokoro takes a voice name and an accent code (`a` for American English, `b` for British English). The script also writes `voice/lines.json`, which the game reads for subtitles, so the text on screen and the text spoken come from one place.

```python
"""Make the NPC voice lines with Kokoro-82M and log each file."""
import json
import logging
import time
import warnings
from pathlib import Path

import numpy as np
import soundfile as sf
logging.getLogger("torch.distributed.elastic.multiprocessing.redirects").setLevel(logging.ERROR)
from huggingface_hub import snapshot_download
from kokoro import KPipeline

from asset_log import SHIPPED, log_asset

warnings.filterwarnings("ignore")
REPO = "hexgrad/Kokoro-82M"
RATE = 24000
OUT = SHIPPED / "voice"

# lang is Kokoro's accent code: "a" American English, "b" British English.
LINES = [
    {"id": "line-lamplighter", "who": "lamplighter", "name": "Lamplighter", "voice": "bm_george", "lang": "b",
     "text": "Keep that lantern lit, courier. The rooftops get dark after midnight."},
    {"id": "line-courier", "who": "courier", "name": "Courier", "voice": "af_heart", "lang": "a",
     "text": "Got it. One more roof and I'm home."},
    {"id": "line-dispatcher", "who": "dispatcher", "name": "Dispatcher", "voice": "am_michael", "lang": "a",
     "text": "Lantern delivered. Nice running tonight."},
]

OUT.mkdir(parents=True, exist_ok=True)
revision = Path(snapshot_download(REPO, allow_patterns=["config.json"])).name
start = time.perf_counter()
pipelines = {lang: KPipeline(lang_code=lang, repo_id=REPO, device="cpu") for lang in sorted({l["lang"] for l in LINES})}
print(f"loaded Kokoro for accents {', '.join(pipelines)} in {time.perf_counter() - start:.1f} s")
for line in LINES:
    start = time.perf_counter()
    chunks = [audio.numpy() for _, _, audio in pipelines[line["lang"]](line["text"], voice=line["voice"])]
    audio = np.concatenate(chunks)
    line["file"] = f"{line['who']}.wav"
    path = OUT / line["file"]
    sf.write(path, audio, RATE, subtype="PCM_16")
    seconds = time.perf_counter() - start
    info = sf.info(path)
    print(f"{line['file']:<16} voice {line['voice']:<10} {info.duration:5.2f} s audio, {info.samplerate} Hz, "
          f"{info.channels} channel, made in {seconds:4.1f} s")
    log_asset(path, "voice line", "kokoro", revision, line["text"], f"voice={line['voice']}, lang={line['lang']}", seconds)

(OUT / "lines.json").write_text(json.dumps(LINES, indent=2) + "\n")
print(f"wrote {len(LINES)} lines and voice/lines.json")
```
*File: `scripts/make_voices.py`*

```bash
python scripts/make_voices.py
```

![Terminal output: Kokoro loaded in 5.5 seconds, three lines of 5.08, 2.58 and 3.42 seconds at 24000 Hz, each made in about a second](images/08-voices.png)

Loading the two accents took 5.5 seconds. After that each line took 0.8 to 1.1 seconds on the CPU, for 2.58 to 5.08 seconds of speech at 24000 Hz. That is fast enough to regenerate every line whenever you change the script.

## Step 5: Make a music loop

Two details make this script longer than a plain "generate" call.

- **Checkpoints.** ACE-Step expects its models in one checkpoints folder, and it overwrites its model code files there when they differ from its own. `link_checkpoints()` makes that folder with symlinks to the weights in the Hugging Face cache and real copies of the small files, so ACE-Step never writes into the shared cache. ACE-Step's start-up check also wants the 1.7B language model, which this script never loads, so the script skips that check instead of downloading the rest of the 10.1 GB repository.
- **The loop.** A game loop must restart without a click or a jump in the beat. The script generates 30 seconds at 90 beats per minute, keeps 8 whole bars starting after the first bar, and blends the 80 ms that came right after the cut into the start, so the end flows into the beginning.

```python
"""Make a music loop with ACE-Step 1.5 (turbo DiT, no language model) and log it.

Run it with ACE-Step's own Python: tools/ACE-Step-1.5/.venv/bin/python scripts/make_music.py
"""
import logging
import os
import resource
import shutil
import sys
import time
from pathlib import Path

import numpy as np
import soundfile as sf
from huggingface_hub import snapshot_download

from asset_log import ROOT, SHIPPED, log_asset

REPO = "ACE-Music/Ace-Step1.5"
PARTS = ["acestep-v15-turbo", "vae", "Qwen3-Embedding-0.6B"]
CKPT = ROOT / "tools" / "ace-checkpoints"
OUT = SHIPPED / "music" / "night-loop.wav"

CAPTION = "calm lo-fi night city theme for a 2D platformer, soft electric piano, warm bass, brushed drums, instrumental"
BPM, BARS, SEED = 90, 8, 4242
GENERATE_SECONDS = 30


def link_checkpoints():
    """Point ACE-Step at the Hugging Face cache without letting it write into the cache.

    Weights are symlinks to the cached files. Small files are copied, because ACE-Step
    overwrites its model code files in the checkpoint folder when they differ from its own.
    """
    snap = Path(snapshot_download(REPO, allow_patterns=[f"{p}/*" for p in PARTS]))
    for f in snap.rglob("*"):
        if f.is_dir():
            continue
        dst = CKPT / f.relative_to(snap)
        dst.parent.mkdir(parents=True, exist_ok=True)
        if dst.is_symlink() or dst.exists():
            dst.unlink()
        if f.suffix in {".safetensors", ".bin", ".pt"}:
            dst.symlink_to(f.resolve())
        else:
            shutil.copyfile(f, dst)
    return snap.name


revision = link_checkpoints()
os.environ["ACESTEP_CHECKPOINTS_DIR"] = str(CKPT)

# ACE-Step reads the variable above when it is imported, so these imports come after it.
logging.getLogger("torch.distributed.elastic.multiprocessing.redirects").setLevel(logging.ERROR)
from acestep.handler import AceStepHandler
from acestep.inference import GenerationConfig, GenerationParams, generate_music
from acestep.llm_inference import LLMHandler
from loguru import logger

logger.remove()
logger.add(sys.stderr, level="WARNING", format="{level}: {message}")

t0 = time.perf_counter()
dit = AceStepHandler()
# The start-up check wants all four parts of the main repo, including the 1.7B language model.
# This script never loads that model, so it skips the check instead of downloading 3.7 GB.
dit._ensure_models_present = lambda **kwargs: None
status, ok = dit.initialize_service(project_root=str(ROOT), config_path="acestep-v15-turbo", device="auto")
if not ok:
    sys.exit(f"ACE-Step did not start: {status}")
load_s = time.perf_counter() - t0
print(f"loaded ACE-Step turbo on {dit.device} in {load_s:.1f} s")

t1 = time.perf_counter()
params = GenerationParams(caption=CAPTION, instrumental=True, bpm=BPM, timesignature="4", duration=GENERATE_SECONDS,
                          inference_steps=8, seed=SEED, thinking=False)
config = GenerationConfig(batch_size=1, audio_format="wav", use_random_seed=False, seeds=[SEED])
tmp = ROOT / "tools" / "ace-out"
result = generate_music(dit, LLMHandler(), params, config, save_dir=str(tmp))
if not result.success:
    sys.exit(f"generation failed: {result.error}")
gen_s = time.perf_counter() - t1
raw_path = result.audios[0]["path"]
audio, rate = sf.read(raw_path, always_2d=True)
print(f"generated {len(audio) / rate:.2f} s of audio at {rate} Hz, {audio.shape[1]} channels, in {gen_s:.1f} s")

# Cut a whole number of bars so the beat lands in the same place every time the loop restarts.
bar = 4 * 60 / BPM
start = int(round(bar * rate))  # skip the first bar, where the model often fades in
length = int(round(BARS * bar * rate))
fade = int(0.08 * rate)
loop = audio[start:start + length].copy()
seam_before = float(np.abs(loop[-1] - loop[0]).max())
# Blend the audio that came right after the cut into the first 80 ms, so the end flows into the start.
ramp = np.linspace(0, 1, fade)[:, None]
loop[:fade] = loop[:fade] * ramp + audio[start + length:start + length + fade] * (1 - ramp)
seam_after = float(np.abs(loop[-1] - loop[0]).max())

OUT.parent.mkdir(parents=True, exist_ok=True)
sf.write(OUT, loop, rate, subtype="PCM_16")
info = sf.info(OUT)
print(f"loop: {BARS} bars at {BPM} BPM = {info.duration:.2f} s, {info.samplerate} Hz, {info.channels} channels")
print(f"seam jump (end to start): {seam_before:.3f} before the blend, {seam_after:.3f} after")
peak_rss = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1024 ** 3
print(f"peak process memory: {peak_rss:.1f} GB")
try:
    import mlx.core as mx
    print(f"peak MLX memory: {mx.get_peak_memory() / 1024 ** 3:.1f} GB")
except Exception:
    pass
log_asset(OUT, "music loop", "ace-step", revision, CAPTION,
          f"bpm={BPM}, seed={SEED}, steps=8, {GENERATE_SECONDS} s generated, {BARS} bars kept", load_s + gen_s)
print(f"wrote {OUT.relative_to(ROOT)}")
```
*File: `scripts/make_music.py`*

```bash
tools/ACE-Step-1.5/.venv/bin/python scripts/make_music.py
```

![Terminal output: ACE-Step loaded in 119.1 s, 30 s generated in 128.8 s, 8 bars at 90 BPM = 21.33 s at 48000 Hz, seam jump 0.047 before and 0.007 after, peak MLX memory 11.1 GB, then two warnings and the diffusion progress bar](images/09-music.png)

The numbers to read:

- Loading took 119.1 seconds and generating took 128.8 seconds. In the progress bar the first of the 8 diffusion steps took about 40 seconds and the later ones a few seconds each. This tutorial did not measure why the first step is slow.
- Peak MLX memory was 11.1 GB, and the process itself peaked at 5.2 GB. On a 16 GB Mac this fits, but close other large apps first. The image model needed about 3 GB.
- The loop is 21.33 seconds, exactly 8 bars at 90 BPM, at 48000 Hz in stereo. The jump in sample value from the last frame to the first frame fell from 0.047 to 0.007 after the blend.
- The two warnings are expected. `bitsandbytes` is only used for training. The "model code mismatch" warning is ACE-Step copying its newer model code into the checkpoints folder, which is the reason for `link_checkpoints()`.

The cut assumes the model kept to 90 BPM and started on the beat. It did not have to, and your ear is the final check. Play the file on repeat before you ship it.

## Step 6: Synthesise the sound effects

Jumps, pickups and landings are short and change often while you tune a game, so they are code. Each effect is a recipe: a source (an oscillator wave or noise), a pitch move and a volume envelope. `renderSfx()` renders an effect offline, so you can measure it without speakers.

```javascript
// Sound effects made in the browser with the Web Audio API. No audio files.
// Each effect is a recipe: a sound source, a pitch move and a volume envelope.

const RECIPES = {
  jump: { wave: 'square', from: 260, to: 720, seconds: 0.16, volume: 0.25 },
  pickup: { wave: 'sine', notes: [880, 1320], seconds: 0.09, volume: 0.35 },
  land: { noise: true, cutoff: 900, seconds: 0.12, volume: 0.6 },
  fall: { wave: 'sawtooth', from: 420, to: 70, seconds: 0.45, volume: 0.2 },
};

export const SFX_NAMES = Object.keys(RECIPES);

function envelope(ctx, out, start, seconds, volume) {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  gain.connect(out);
  return gain;
}

function sweep(ctx, out, r, start) {
  const osc = ctx.createOscillator();
  osc.type = r.wave;
  osc.frequency.setValueAtTime(r.from, start);
  osc.frequency.exponentialRampToValueAtTime(r.to, start + r.seconds);
  osc.connect(envelope(ctx, out, start, r.seconds, r.volume));
  osc.start(start);
  osc.stop(start + r.seconds);
  return { node: osc, end: start + r.seconds };
}

function notes(ctx, out, r, start) {
  let node;
  r.notes.forEach((hz, i) => {
    const t = start + i * r.seconds;
    node = ctx.createOscillator();
    node.type = r.wave;
    node.frequency.setValueAtTime(hz, t);
    node.connect(envelope(ctx, out, t, r.seconds, r.volume));
    node.start(t);
    node.stop(t + r.seconds);
  });
  return { node, end: start + r.notes.length * r.seconds };
}

function noise(ctx, out, r, start) {
  const frames = Math.ceil(ctx.sampleRate * r.seconds);
  const buffer = ctx.createBuffer(1, frames, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let seed = 7;
  for (let i = 0; i < frames; i++) {
    seed = (seed * 16807) % 2147483647;
    data[i] = (seed / 2147483647) * 2 - 1;
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = r.cutoff;
  src.connect(filter);
  filter.connect(envelope(ctx, out, start, r.seconds, r.volume));
  src.start(start);
  return { node: src, end: start + r.seconds };
}

// Schedules one effect and returns the node that ends last and the end time.
export function playSfx(ctx, out, name, start = ctx.currentTime) {
  const r = RECIPES[name];
  if (!r) throw new Error(`unknown sound effect "${name}", try one of ${SFX_NAMES.join(', ')}`);
  if (r.noise) return noise(ctx, out, r, start);
  if (r.notes) return notes(ctx, out, r, start);
  return sweep(ctx, out, r, start);
}

// Renders one effect offline so its samples can be measured or drawn.
export async function renderSfx(name, sampleRate = 44100) {
  const r = RECIPES[name];
  const seconds = (r.notes ? r.notes.length : 1) * r.seconds + 0.05;
  const ctx = new OfflineAudioContext(1, Math.ceil(sampleRate * seconds), sampleRate);
  playSfx(ctx, ctx.destination, name, 0);
  return ctx.startRendering();
}
```
*File: `game/src/sfx.js`*

A small page renders all four effects, draws their waveforms and has a button to play each one.

```javascript
import { SFX_NAMES, playSfx, renderSfx } from './sfx.js';

function draw(canvas, samples) {
  const g = canvas.getContext('2d');
  const mid = canvas.height / 2;
  g.strokeStyle = '#f2b544';
  g.beginPath();
  for (let x = 0; x < canvas.width; x++) {
    const i = Math.floor((x / canvas.width) * samples.length);
    g.lineTo(x, mid - samples[i] * mid * 0.95);
  }
  g.stroke();
}

const report = [];
let live;
for (const name of SFX_NAMES) {
  const buffer = await renderSfx(name);
  const samples = buffer.getChannelData(0);
  let peak = 0;
  let sum = 0;
  for (const s of samples) {
    peak = Math.max(peak, Math.abs(s));
    sum += s * s;
  }
  const row = {
    name,
    seconds: +buffer.duration.toFixed(3),
    sampleRate: buffer.sampleRate,
    peak: +peak.toFixed(3),
    rms: +Math.sqrt(sum / samples.length).toFixed(3),
  };
  report.push(row);

  const el = document.createElement('div');
  el.className = 'fx';
  el.innerHTML = `<button>${name}</button><canvas width="420" height="70"></canvas>
    <span><code>${row.seconds} s</code>, ${row.sampleRate} Hz, peak ${row.peak}, RMS ${row.rms}</span>`;
  el.querySelector('button').onclick = () => {
    live ??= new AudioContext();
    playSfx(live, live.destination, name);
  };
  draw(el.querySelector('canvas'), samples);
  document.getElementById('list').append(el);
}
window.__sfxReport = report;
```
*File: `game/src/sfx-lab.js`*

`play.mjs` builds the game with Vite, serves it on port 5144, opens the pages in Chrome with Playwright and prints what each page reports.

```
// Opens the built game in Chrome with Playwright and prints what the page reports.
//   node scripts/play.mjs sfx     render the four sound effects and screenshot their waveforms
//   node scripts/play.mjs scene   play Lantern Run to the lantern and print every sound it started
//   node scripts/play.mjs sprites show the made sprites, and the transparent-background mistake, on a checkerboard
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import net from 'node:net';
import { chromium } from 'playwright';

const mode = process.argv[2];
const PORT = 5144;
const BASE = `http://127.0.0.1:${PORT}/`;

function waitForPort(ms) {
  const end = Date.now() + ms;
  return new Promise((resolve, reject) => {
    const tryOnce = () => {
      const s = net.connect(PORT, '127.0.0.1', () => { s.end(); resolve(); });
      s.on('error', () => (Date.now() > end ? reject(new Error(`nothing on port ${PORT}`)) : setTimeout(tryOnce, 200)));
    };
    tryOnce();
  });
}

const server = mode === 'sprites' ? null : spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'],
  { stdio: 'ignore', detached: true });
const browser = await chromium.launch({ channel: 'chrome' });
let failed = false;
try {
  if (server) await waitForPort(20000);
  const page = await browser.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 2 });
  page.on('pageerror', (e) => { console.log('page error:', e.message); failed = true; });
  mkdirSync('shots', { recursive: true });

  if (mode === 'sprites') {
    const files = [['../assets/raw/courier-naive.png', 'asked for a transparent background'],
      ...['courier', 'lantern', 'rooftop', 'skyline'].map((n) => [`public/assets/sprites/${n}.png`, n])];
    const cells = files.filter(([f]) => existsSync(f)).map(([f, label]) =>
      `<figure><img src="data:image/png;base64,${readFileSync(f).toString('base64')}"><figcaption>${label}</figcaption></figure>`);
    await page.setViewportSize({ width: 1280, height: 300 });
    await page.setContent(`<style>body{margin:0;padding:16px;display:flex;gap:16px;align-items:end;font:14px system-ui;
      background:repeating-conic-gradient(#bbb 0 25%,#eee 0 50%) 0 0/20px 20px}
      figure{margin:0;text-align:center} img{height:200px;image-rendering:pixelated}
      figcaption{background:#fff;padding:2px 6px;margin-top:6px}</style>${cells.join('')}`);
    for (const [f, label] of files) console.log(`${existsSync(f) ? 'shown' : 'missing'}  ${f.replaceAll('../', '')}  (${label})`);
    await page.screenshot({ path: 'shots/sprites.png' });
    console.log('saved shots/sprites.png');
  } else if (mode === 'sfx') {
    await page.setViewportSize({ width: 820, height: 380 });
    await page.goto(BASE + 'sfx.html');
    const report = await page.waitForFunction(() => window.__sfxReport).then((h) => h.jsonValue());
    for (const r of report) {
      console.log(`${r.name.padEnd(7)} ${r.seconds.toFixed(3)} s  ${r.sampleRate} Hz  peak ${r.peak.toFixed(3)}  RMS ${r.rms.toFixed(3)}`);
      if (r.peak === 0) failed = true;
    }
    await page.screenshot({ path: 'shots/sfx.png' });
    console.log('saved shots/sfx.png');
  } else if (mode === 'scene') {
    console.log(`Chrome ${browser.version()}`);
    await page.goto(BASE);
    await page.waitForFunction(() => window.__game?.scene.scenes[0]?.courier);
    const loaded = await page.evaluate(() => {
      const s = window.__game.scene.scenes[0];
      const img = (k) => { const src = s.textures.get(k).source[0]; return `${k} ${src.width}x${src.height}`; };
      const snd = (k) => `${k} ${s.cache.audio.get(k).duration.toFixed(2)} s at ${s.cache.audio.get(k).sampleRate} Hz`;
      return [...['skyline', 'rooftop', 'courier', 'lantern'].map(img),
        ...['music', 'line-lamplighter', 'line-dispatcher'].map(snd), `audio context ${s.sound.context.sampleRate} Hz`];
    });
    loaded.forEach((l) => console.log('loaded', l));

    await page.keyboard.press('ArrowRight');
    await page.keyboard.down('ArrowRight');
    let shot = false;
    // Jump when the courier is near the end of a roof, like a player would.
    const edges = await page.evaluate(() => window.__roofs.map((r) => r.x + r.w));
    for (let i = 0; i < 600; i++) {
      const c = await page.evaluate(() => {
        const s = window.__game.scene.scenes[0];
        return { x: s.courier.x, grounded: s.courier.body.blocked.down };
      });
      if (c.grounded && edges.some((e) => e - c.x > 0 && e - c.x < 70)) {
        await page.keyboard.down('ArrowUp');
        await page.waitForTimeout(80);
        await page.keyboard.up('ArrowUp');
      }
      if (!shot && c.x > 1640) {
        await page.screenshot({ path: 'shots/scene.png' });
        shot = true;
      }
      if (await page.evaluate(() => window.__played.some((p) => p.key === 'dispatcher.wav'))) break;
      await page.waitForTimeout(30);
    }
    await page.keyboard.up('ArrowRight');
    await page.waitForTimeout(400);
    const played = await page.evaluate(() => window.__played);
    console.log('\nplayed-event log from the page:');
    for (const p of played) {
      const extra = [p.seconds && `${p.seconds} s`, p.loop && 'loop'].filter(Boolean).join(', ');
      console.log(`  t=${p.audioTime.toFixed(2)} s  ${p.state.padEnd(9)} ${p.what.padEnd(5)} ${p.key.padEnd(16)} ${extra.padEnd(12)} level after 300 ms ${p.levelAfter300ms}`);
    }
    const now = await page.evaluate(() => window.__game.scene.scenes[0].status());
    console.log(`\nat the end: audio context ${now.context}, clock ${now.audioTime} s, output level ${now.level}`);
    console.log(`music playing: ${now.musicPlaying}, position ${now.musicPosition} s, loop: ${now.musicLoops}`);
    const kinds = new Set(played.map((p) => p.what));
    const heard = played.filter((p) => p.levelAfter300ms > 0.001).length;
    console.log(`\nkinds played: ${[...kinds].sort().join(', ')}; events with sound at the output: ${heard} of ${played.length}`);
    console.log(`lantern picked up: ${played.some((p) => p.key === 'dispatcher.wav')}; screenshot taken: ${shot}`);
    if (!['music', 'voice', 'sfx'].every((k) => kinds.has(k)) || !shot || !now.musicPlaying) failed = true;
  } else {
    throw new Error('use: node scripts/play.mjs sprites|sfx|scene');
  }
} finally {
  await browser.close();
  if (server) process.kill(-server.pid);
}
process.exit(failed ? 1 : 0);
```
*File: `game/scripts/play.mjs`*

```bash
npm run build && node scripts/play.mjs sfx
```

![Chrome screenshot: four sound effects with waveforms, jump 0.21 s, pickup 0.23 s with two notes, land 0.17 s of filtered noise, fall 0.5 s, all at 44100 Hz](images/10-sfx.png)

The four effects last 0.17 to 0.5 seconds at 44100 Hz, with peaks between 0.19 and 0.348. You can see the shapes: two separate notes for the pickup, a short burst of filtered noise for the landing, and a long falling sweep for the fall.

## Step 7: Load everything into Lantern Run

The scene loads the four images, the music and the voice lines listed in `lines.json`. Sound starts on the first key press, because Chrome does not let a page play sound before the player does something. Every sound the scene starts goes into `window.__played`, with the audio clock time, the audio context state and the output level 300 ms later. An `AnalyserNode` on Phaser's main volume node measures that level.

```javascript
import Phaser from 'phaser';
import { playSfx } from './sfx.js';

const A = 'assets/';
const ROOFS = [
  { x: 0, w: 520, y: 430 },
  { x: 600, w: 360, y: 380 },
  { x: 1040, w: 420, y: 440 },
  { x: 1540, w: 520, y: 400 },
];

// Every sound the game starts goes into this log, with the audio clock time and the
// output level a moment later, so a test can prove playback without hearing it.
const played = [];
window.__played = played;
window.__roofs = ROOFS;

class LanternRun extends Phaser.Scene {
  preload() {
    this.load.image('skyline', A + 'sprites/skyline.png');
    this.load.image('rooftop', A + 'sprites/rooftop.png');
    this.load.image('courier', A + 'sprites/courier.png');
    this.load.image('lantern', A + 'sprites/lantern.png');
    this.load.json('lines', A + 'voice/lines.json');
    this.load.audio('music', A + 'music/night-loop.wav');
    this.load.on('filecomplete-json-lines', (key, type, lines) => {
      for (const line of lines) this.load.audio(line.id, A + 'voice/' + line.file);
    });
  }

  create() {
    const worldWidth = 2060;
    this.physics.world.setBounds(0, 0, worldWidth, 700);
    this.add.image(0, 0, 'skyline').setOrigin(0).setDisplaySize(960, 540).setScrollFactor(0);

    const roofs = this.physics.add.staticGroup();
    for (const r of ROOFS) {
      const roof = this.add.tileSprite(r.x, r.y, r.w, 540 - r.y + 60, 'rooftop').setOrigin(0).setTileScale(0.25);
      roofs.add(roof);
    }

    this.courier = this.physics.add.sprite(80, 300, 'courier').setScale(96 / this.textures.get('courier').source[0].height);
    this.courier.body.setSize(this.courier.width * 0.5, this.courier.height * 0.9);
    this.physics.add.collider(this.courier, roofs, () => this.onLand());

    this.lantern = this.physics.add.staticImage(1900, 340, 'lantern');
    this.lantern.setScale(56 / this.lantern.height).refreshBody();
    this.physics.add.overlap(this.courier, this.lantern, () => this.onPickup());

    this.cameras.main.setBounds(0, 0, worldWidth, 540).startFollow(this.courier, true, 0.1, 0.1);
    this.keys = this.input.keyboard.createCursorKeys();
    this.subtitle = this.add.text(480, 500, 'Press any key to start', {
      font: '20px system-ui, sans-serif', color: '#f6e7c1', backgroundColor: '#000a', padding: { x: 10, y: 6 },
    }).setOrigin(0.5).setScrollFactor(0).setDepth(10);
    this.nowPlaying = this.add.text(12, 10, '', { font: '14px monospace', color: '#9fd0ff' }).setScrollFactor(0).setDepth(10);

    const ctx = this.sound.context;
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 2048;
    this.sound.masterVolumeNode.connect(this.analyser);

    this.lines = Object.fromEntries(this.cache.json.get('lines').map((l) => [l.who, l]));
    this.physics.pause();
    this.input.keyboard.once('keydown', () => this.start());
  }

  level() {
    const data = new Float32Array(this.analyser.fftSize);
    this.analyser.getFloatTimeDomainData(data);
    return Math.sqrt(data.reduce((s, v) => s + v * v, 0) / data.length);
  }

  log(what, key, extra = {}) {
    const ctx = this.sound.context;
    const entry = { what, key, audioTime: +ctx.currentTime.toFixed(3), state: ctx.state, ...extra };
    played.push(entry);
    this.time.delayedCall(300, () => { entry.levelAfter300ms = +this.level().toFixed(4); });
  }

  say(who) {
    const line = this.lines[who];
    const sound = this.sound.add(line.id);
    sound.play();
    this.subtitle.setText(`${line.name}: "${line.text}"`);
    this.log('voice', line.file, { seconds: +sound.duration.toFixed(2) });
  }

  sfx(name) {
    playSfx(this.sound.context, this.sound.masterVolumeNode, name);
    this.log('sfx', name);
  }

  status() {
    const ctx = this.sound.context;
    return { context: ctx.state, audioTime: +ctx.currentTime.toFixed(2), level: +this.level().toFixed(4),
      musicPlaying: this.music.isPlaying, musicPosition: +this.music.seek.toFixed(2), musicLoops: this.music.loop };
  }

  start() {
    this.physics.resume();
    this.music = this.sound.add('music', { loop: true, volume: 0.5 });
    this.music.play();
    this.nowPlaying.setText('music: night-loop.wav (loop)');
    this.log('music', 'night-loop.wav', { seconds: +this.music.duration.toFixed(2), loop: this.music.loop });
    this.say('lamplighter');
  }

  onLand() {
    if (this.wasInAir && this.courier.body.blocked.down) this.sfx('land');
    this.wasInAir = false;
  }

  onPickup() {
    if (this.lantern.visible === false) return;
    this.lantern.setVisible(false);
    this.lantern.body.enable = false;
    this.sfx('pickup');
    this.say('dispatcher');
  }

  update() {
    if (this.physics.world.isPaused) return;
    const body = this.courier.body;
    const speed = 240;
    if (this.keys.left.isDown) this.courier.setVelocityX(-speed).setFlipX(true);
    else if (this.keys.right.isDown) this.courier.setVelocityX(speed).setFlipX(false);
    else this.courier.setVelocityX(0);

    if ((this.keys.up.isDown || this.keys.space.isDown) && body.blocked.down) {
      this.courier.setVelocityY(-560);
      this.wasInAir = true;
      this.sfx('jump');
    }
    if (!body.blocked.down) this.wasInAir = true;

    if (this.courier.y > 640) {
      this.sfx('fall');
      this.courier.setPosition(80, 300).setVelocity(0, 0);
    }
  }
}

window.__game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: 960,
  height: 540,
  backgroundColor: '#0b0e17',
  physics: { default: 'arcade', arcade: { gravity: { y: 1300 } } },
  scene: LanternRun,
});
```
*File: `game/src/main.js`*

```bash
node scripts/play.mjs scene
```

```text
Chrome 158.0.8127.89
loaded skyline 768x432
loaded rooftop 512x512
loaded courier 146x192
loaded lantern 72x112
loaded music 21.33 s at 44100 Hz
loaded line-lamplighter 5.07 s at 44100 Hz
loaded line-dispatcher 3.42 s at 44100 Hz
loaded audio context 44100 Hz

played-event log from the page:
  t=0.00 s  suspended music night-loop.wav   21.33 s, loop level after 300 ms 0.0203
  t=0.00 s  suspended voice lamplighter.wav  5.07 s       level after 300 ms 0.0203
  t=0.31 s  running   sfx   land                          level after 300 ms 0.0855
  t=1.50 s  running   sfx   jump                          level after 300 ms 0.0627
  t=2.25 s  running   sfx   land                          level after 300 ms 0.0924
  t=3.34 s  running   sfx   jump                          level after 300 ms 0.0316
  t=4.29 s  running   sfx   land                          level after 300 ms 0.0182
  t=5.42 s  running   sfx   jump                          level after 300 ms 0.015
  t=6.19 s  running   sfx   land                          level after 300 ms 0.0296
  t=7.37 s  running   sfx   pickup                        level after 300 ms 0.0093
  t=7.37 s  running   voice dispatcher.wav   3.42 s       level after 300 ms 0.0093

at the end: audio context running, clock 7.8 s, output level 0.0275
music playing: true, position 7.8 s, loop: true

kinds played: music, sfx, voice; events with sound at the output: 11 of 11
lantern picked up: true; screenshot taken: true
```

Read the log from the top:

- **Loaded.** The sprites have the sizes from Step 3. Chrome decoded the music and voices at the audio context's rate, 44100 Hz, so the files' 48000 and 24000 Hz do not matter to the game. The durations match: 21.33 seconds for the music, 5.07 and 3.42 seconds for the voice lines.
- **Played.** The music and the lamplighter's line started at audio time 0.00, while the context was still `suspended`. Chrome resumes it after the key press, and both sounds start once it does. Then the landings and jumps, the pickup sound and the dispatcher's line when the courier reached the lantern. In this run all 11 events had sound at the output 300 ms later. In the replay the context took longer to resume, and the first 3 events read 0, so the level check alone is not proof. The end status is.
- **At the end.** The audio context was running, and the music's position equalled the audio clock, so the music had played from the start without a stop, on loop.

Timings and levels change from run to run. The kinds of events and the order do not.

## Step 8: Check the asset log

The last check compares the log with the files the game ships. It fails if a file has no entry, if an entry points at a missing file, or if a file changed after it was logged, for example after you edited a sprite by hand.

```bash
python scripts/asset_log.py
```

![Terminal output: eight files with model, revision, licence and date, the sound effects as your own code, and shipped files 8, logged files 8, problems 0](images/12-asset-log.png)

It also writes `asset-log/ASSET_LOG.md`. Put it in your game's repository next to your credits:

```markdown
# Asset log

| File | Kind | Model | Revision | Licence | Source | Made | Prompt or text |
|---|---|---|---|---|---|---|---|
| music/night-loop.wav | music loop | ACE-Step 1.5 turbo | 19671f406d | mit | https://huggingface.co/ACE-Music/Ace-Step1.5 | 2026-12-03 | calm lo-fi night city theme for a 2D platformer, soft electric piano, warm bass, brushed drums, instrumental |
| sprites/courier.png | sprite | FLUX.2 [klein] 4B (4-bit MLX) | 860e87183c | apache-2.0 | https://huggingface.co/mlx-community/flux2-klein-4b-4bit | 2026-12-03 | 2D pixel art game sprite, side view, clean outline, centered, a night courier in a dark hooded coat running to the right, holding a small glowing lantern, full body, on a plain flat magenta background |
| sprites/lantern.png | sprite | FLUX.2 [klein] 4B (4-bit MLX) | 860e87183c | apache-2.0 | https://huggingface.co/mlx-community/flux2-klein-4b-4bit | 2026-12-03 | 2D pixel art game sprite, side view, clean outline, centered, a small brass oil lantern with a warm orange glow, game pickup item, on a plain flat magenta background |
| sprites/rooftop.png | texture | FLUX.2 [klein] 4B (4-bit MLX) | 860e87183c | apache-2.0 | https://huggingface.co/mlx-community/flux2-klein-4b-4bit | 2026-12-03 | seamless tileable game texture, dark slate roof tiles at night, flat, even lighting, pixel art |
| sprites/skyline.png | texture | FLUX.2 [klein] 4B (4-bit MLX) | 860e87183c | apache-2.0 | https://huggingface.co/mlx-community/flux2-klein-4b-4bit | 2026-12-03 | 2D pixel art game background, night city skyline silhouette, small lit windows, deep blue sky with stars, no text |
| voice/courier.wav | voice line | Kokoro-82M v1.0 | f3ff357179 | apache-2.0 | https://huggingface.co/hexgrad/Kokoro-82M | 2026-12-03 | Got it. One more roof and I'm home. |
| voice/dispatcher.wav | voice line | Kokoro-82M v1.0 | f3ff357179 | apache-2.0 | https://huggingface.co/hexgrad/Kokoro-82M | 2026-12-03 | Lantern delivered. Nice running tonight. |
| voice/lamplighter.wav | voice line | Kokoro-82M v1.0 | f3ff357179 | apache-2.0 | https://huggingface.co/hexgrad/Kokoro-82M | 2026-12-03 | Keep that lantern lit, courier. The rooftops get dark after midnight. |
| sfx: jump, pickup, land, fall | sound effect | none (Web Audio API code) | - | your own code | game/src/sfx.js | - | - |
```
*File: `asset-log/ASSET_LOG.md`*

## Troubleshooting

- **My sprite has a white or checkered square behind it.** The prompt asked for transparency. Ask for a flat colour and cut it out, as in Step 3.
- **A pink outline is left around the sprite.** The model softened the edge into the key colour. Raise the margin in `cut_out()` or pick a key colour further from the object.
- **The first voice line stops to download something.** That is misaki fetching the spaCy English model. Install it from `requirements.txt` first.
- **ACE-Step starts downloading gigabytes.** Its start-up check wants all four parts of the main repository. Keep the line in `make_music.py` that skips the check, or download the language model if you want to use it.
- **The music step is slow or the Mac stalls.** It needed 11.1 GB of MLX memory here. Close other large apps, and do not run it at the same time as the image step.
- **`pip install` of the requirements is very slow.** It downloads one file at a time. On a slow or shared connection `uv pip install` was much faster here, because it downloads several files at once.
- **No sound in the game.** Click or press a key first. Chrome keeps the audio context suspended until the player does something.

## Frequently asked questions

**Can I use AI-generated art in a game I publish?**

The models used here allow commercial use. FLUX.2 [klein] 4B and Kokoro are Apache 2.0, and ACE-Step 1.5 is MIT, and their model cards say so. The [klein] 9B models are non-commercial. A model licence does not settle who owns the output, so keep the asset log and ask for legal advice before you sell the game.

**Which open model can make voice lines?**

Kokoro-82M made three NPC lines here, each in about a second on a laptop CPU, at 24000 Hz. Qwen3-TTS is another open option on the event list. It was not tested here.

**How do I add sound effects without audio files?**

Build them with the Web Audio API: an oscillator or noise source, a pitch change and a volume envelope. The four effects in Step 6 are 0.17 to 0.5 seconds long and need no files and no licence.

## What to try next

- Ask FLUX.2 [klein] for a 4-frame run cycle on one image and slice it into a Phaser sprite sheet.
- Add a second music loop for the rooftop chase and cross-fade between the two.
- Give every NPC a subtitle and a voice from `lines.json`, and regenerate all lines in one run.

## How this tutorial was tested

- Date: 3 December 2026, on macOS 26.6.2, Apple M5, 16 GB of memory, with three other builds running on the same machine. Versions are in the introduction.
- The code in this article is copied from the project files by a script. The output comes from saved logs of real runs.
- Every step was run from a clean state, then replayed from an empty copy of the folder with fresh Python environments and a fresh `npm install`. The model weights (4.6 + 0.4 + 6.3 GB, Step 2) came from the local Hugging Face cache in both runs, and packages came from the local uv and npm caches. The first download is not timed here.
- Terminal screenshots are rendered from the saved output of the run. They are not captures of a terminal window. The sprite sheet, sound effect and game screenshots are real Chrome screenshots taken by Playwright with the installed Google Chrome 158.
- Audio was checked from saved numbers (durations, sample rates, output levels and the page's own log), not by listening in the test.
- With the same seeds, the replay made byte-identical images and an identical music file. The voice files differed slightly at the byte level but had the same durations.
- Not run: Z-Image, the official full-size FLUX.2 [klein] 4B weights, the [klein] 9B models, Qwen3-TTS, ACE-Step's language model, the hosted services named above, Windows, Linux, Intel Macs, Macs with 8 GB of memory, browsers other than Chrome, and the `npm run dev` server.


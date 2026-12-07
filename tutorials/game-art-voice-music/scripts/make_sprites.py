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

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

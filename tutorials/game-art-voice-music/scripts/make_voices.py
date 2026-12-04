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

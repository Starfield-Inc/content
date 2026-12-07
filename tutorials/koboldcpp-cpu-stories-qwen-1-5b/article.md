---
title: Write short stories on a plain CPU with KoboldCpp and a 1.5B open model
slug: koboldcpp-cpu-stories-qwen-1-5b
description: Run the KoboldCpp server on the CPU alone, load a small Apache 2.0 model, and write short stories from a Python script with settings you can change.
---

# Write short stories on a plain CPU with KoboldCpp and a 1.5B open model

KoboldCpp is one program that runs a language model on your own computer. It serves the model at a local web address, and it includes a story editor in the browser. In this tutorial you start the server with the GPU turned off, load a small open model, and write short stories with a Python script. You change the story by changing a settings file.

We ran every step on a Mac with an Apple M5 chip, 10 CPU cores, and 16 GB of RAM. We used the macOS build of KoboldCpp, version 1.125.1. The steps below were tested on that machine only. We did not test Windows or Linux.

## What you need

- A Mac, Linux, or Windows computer. This tutorial was tested on macOS only.
- Python 3. We tested Python 3.14.6.
- About 1.5 GB of free disk space for the program and the model.
- A terminal.

You do not need an account or an API key.

## Step 1: Pick a model

We use **Qwen2.5-1.5B-Instruct** in the GGUF format, quantized to Q4_K_M. Quantized means the weights are stored with fewer bits, so the file is smaller and runs on a CPU.

- Model page: `https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF`
- Licence: Apache License 2.0. The model card header and the LICENSE file both say so. You may use it free of charge, including for your own stories.
- File: `qwen2.5-1.5b-instruct-q4_k_m.gguf`, 1,117,320,736 bytes (about 1.1 GB).

A 1.5B model is small. At the moderate settings below it wrote readable short prose. We did not test longer stories or larger models, which need more memory and more time on a CPU.

## Step 2: Get KoboldCpp

KoboldCpp is published at `https://github.com/LostRuins/koboldcpp`. The current release is v1.125.1, published 2026-11-22. It is licensed under AGPL-3.0.

For an Apple Silicon Mac, download the `koboldcpp-mac-arm64` file from the release page, then make it runnable:

```bash
mkdir -p ~/koboldai/bin ~/koboldai/models
cd ~/koboldai/bin
curl -L -o koboldcpp-mac-arm64 \
  https://github.com/LostRuins/koboldcpp/releases/download/v1.125.1/koboldcpp-mac-arm64
chmod +x koboldcpp-mac-arm64
./koboldcpp-mac-arm64 --version
```

The last command should print `1.125.1`.

Other systems have their own files in the same release, such as `koboldcpp-linux-x64` and `koboldcpp.exe`. Check the release page for the name that matches your system.

If macOS blocks the file, allow it in System Settings under Privacy & Security. The KoboldCpp README links to Apple's guide for this.

## Step 3: Download the model and check it

```bash
cd ~/koboldai/models
curl -L -o qwen2.5-1.5b-instruct-q4_k_m.gguf \
  https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/resolve/main/qwen2.5-1.5b-instruct-q4_k_m.gguf
shasum -a 256 qwen2.5-1.5b-instruct-q4_k_m.gguf
```

The SHA-256 should be:

```
6a1a2eb6d15622bf3c96857206351ba97e1af16c30d7a74ee38970e434e9407e
```

That value matches the LFS hash that Hugging Face lists for this file. If it differs, download the file again.

## Step 4: Start the server with the GPU turned off

Run the server from the folder with the binary:

```bash
cd ~/koboldai/bin
./koboldcpp-mac-arm64 --usecpu --gpulayers 0 \
  --model ~/koboldai/models/qwen2.5-1.5b-instruct-q4_k_m.gguf \
  --host 127.0.0.1 --port 5001 --contextsize 4096 --threads 8
```

What the flags do:

- `--usecpu` asks for CPU only.
- `--gpulayers 0` sets the number of layers sent to the GPU to zero. The KoboldCpp help says `0` disables GPU offload.
- `--contextsize 4096` sets how many tokens the server keeps in view at once.
- `--threads 8` sets the number of CPU threads. Lower it if the machine feels slow.

**Use both `--usecpu` and `--gpulayers 0`.** On our Mac, `--usecpu` by itself did not stop the GPU. The startup log showed `offloaded 29/29 layers to GPU` on the Apple M5 GPU. The version of the command above gave `offloaded 0/29 layers to GPU`. Check the log for that line:

```
load_tensors: offloaded 0/29 layers to GPU
load_tensors:          CPU model buffer size =   125.74 MiB
```

Leave this terminal open. The server keeps running until you stop it with Control-C.

## Step 5: Check that the server answers

In a second terminal, ask for the version:

```bash
curl http://127.0.0.1:5001/api/extra/version
```

The reply includes `"result": "KoboldCpp"` and `"version": "1.125.1"`. Then ask which model is loaded:

```bash
curl http://127.0.0.1:5001/api/v1/model
```

It should return `{"result": "koboldcpp/qwen2.5-1.5b-instruct-q4_k_m"}`.

You can also open `http://localhost:5001` in a browser. KoboldCpp serves KoboldAI Lite, a story editor, on that address. The start screen names the model and the endpoint it found:

![KoboldAI Lite start screen, served by KoboldCpp 1.125.1 with the Qwen model loaded](images/01-kobold-lite-home.png)

The screenshot shows the start screen only. We did not write a story through the browser editor in this test. The rest of the tutorial uses the server's API from a script.

## Step 6: Write the story script

Create a folder named `project`. Put these files in it:

- `story.py`, the script
- `story_settings.json`, the default settings
- `story_settings_wild.json`, a second set of settings to compare
- `.env.example`, the environment variable file to copy from
- `.gitignore`, so the `.env` file stays out of version control

The script uses only the Python standard library. It sends your request to `/api/v1/generate`, which is KoboldCpp's native KoboldAI-style endpoint, and prints the story and the timing.

```python
"""Write one short story with a KoboldCpp server.

Standard library only. Run it from this folder:

    python3 story.py
    python3 story.py --settings story_settings_wild.json --out ../evidence/wild.txt
"""

import argparse
import json
import os
import time
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent

SYSTEM = (
    "You are a fiction writer. Write short stories in plain English. "
    "Use short sentences. Keep the story under 400 words."
)

DEFAULT_REQUEST = (
    "Write a short, quirky story about a lighthouse keeper who opens a "
    "letter in a bottle. The letter is dated next year."
)


def load_env():
    """Read KEY=VALUE lines from project/.env, if the file exists."""
    env_file = HERE / ".env"
    if not env_file.exists():
        return
    for line in env_file.read_text().splitlines():
        line = line.strip()
        if line and not line.startswith("#") and "=" in line:
            key, value = line.split("=", 1)
            os.environ.setdefault(key.strip(), value.strip())


def build_prompt(system, request):
    """Wrap the request in the ChatML format that Qwen2.5 Instruct expects."""
    return (
        f"<|im_start|>system\n{system}<|im_end|>\n"
        f"<|im_start|>user\n{request}<|im_end|>\n"
        "<|im_start|>assistant\n"
    )


def main():
    load_env()
    parser = argparse.ArgumentParser(description="Write one story with KoboldCpp.")
    parser.add_argument("--settings", default=str(HERE / "story_settings.json"),
                        help="JSON file with generation settings")
    parser.add_argument("--request", default=DEFAULT_REQUEST,
                        help="what the story should be about")
    parser.add_argument("--out", help="also save the story to this file")
    args = parser.parse_args()

    settings = json.loads(Path(args.settings).read_text())
    base_url = os.environ.get("KOBOLD_URL", "http://127.0.0.1:5001").rstrip("/")

    body = dict(settings, prompt=build_prompt(SYSTEM, args.request))
    req = urllib.request.Request(
        f"{base_url}/api/v1/generate",
        data=json.dumps(body).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )

    start = time.perf_counter()
    with urllib.request.urlopen(req, timeout=900) as resp:
        data = json.load(resp)
    seconds = time.perf_counter() - start

    result = data["results"][0]
    story = result["text"].strip()
    completion_tokens = result.get("completion_tokens") or 0
    prompt_tokens = result.get("prompt_tokens") or 0

    print(story)
    print()
    print(f"settings file:     {Path(args.settings).name}")
    print(f"prompt tokens:     {prompt_tokens}")
    print(f"new tokens:        {completion_tokens}")
    print(f"wall time (s):     {seconds:.2f}")
    if seconds > 0 and completion_tokens:
        print(f"tokens per second: {completion_tokens / seconds:.2f}")

    if args.out:
        Path(args.out).write_text(story + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
```

Why the prompt has special tags: Qwen2.5 Instruct was trained on a chat format. The tags `<|im_start|>` and `<|im_end|>` mark who is speaking and where each turn ends. Without them, the model explained the idea instead of writing the story. In our first test, a raw sentence as the prompt produced an essay about whether a letter in a bottle could be dated next year.

The settings file holds the generation options. The keys go straight to the API, so the file is also the reference:

```json
{
  "max_context_length": 4096,
  "max_length": 400,
  "temperature": 0.8,
  "top_p": 0.92,
  "top_k": 50,
  "rep_pen": 1.05,
  "rep_pen_range": 256,
  "sampler_seed": 42,
  "stop_sequence": ["<|im_end|>"]
}
```

The `.env.example` file names the server address. It holds no key, because the server runs on your own machine:

```
KOBOLD_URL=http://localhost:5001
# No API key is needed. KoboldCpp runs on your own machine.
# Keep any future key in this file only, never in front-end code.
```

To use it, copy it to `.env`. Leave the real `.env` out of Git. The `.gitignore` file lists it.

## Step 7: Write a story

With the server running, go to the `project` folder and run:

```bash
cd ~/koboldai/project
python3 story.py
```

The first lines of our run looked like this:

> In the coastal town of Whirlpool, there lived a man named Edward. He was the lighthouse keeper on a tiny island where the sea could be treacherous at any time. Edward's job was to keep the lighthouse bright and safe, day or night.

The output ends with timing lines. Your story will match ours only with the same model, settings, seed, and KoboldCpp build.

## Step 8: Change the settings

Each key in the settings file changes one part of the output. These are the keys we tested:

| Key | What it does | What we saw |
| --- | --- | --- |
| `temperature` | Higher values make word choice less predictable. | At 0.8 the story stayed on topic. At 1.25 it drifted (see below). |
| `top_p` | Keeps only the most likely words that add up to this share of the probability. | Used with `temperature`. We kept it at 0.92 and 0.95. |
| `top_k` | Limits the choice to the top N words. | We set it to 50 in the default file and to 0 in the wild file. The API page lists 0 as the minimum and does not say what 0 does, so we did not rely on it. |
| `rep_pen` | Penalizes repeated words. | 1.05 in the default file, 1.1 in the wild file. |
| `rep_pen_range` | How many recent tokens the repetition penalty looks back over. | 256 in both files. |
| `max_length` | The most new tokens to write. A story can stop in the middle of a sentence when this limit is reached. | 400 in both files. |
| `max_context_length` | How many tokens the model can see, prompt included. | 4096, the same as the server's `--contextsize`. |
| `sampler_seed` | Fixes the random choices so the same settings give the same story. | 42 in both files. |
| `stop_sequence` | Stops generation when the model writes this text. | `<|im_end|>`, the end of the assistant's turn. |

Use `sampler_seed`, not `seed`. The native generate endpoint documents `sampler_seed`. In our first test we used `seed`, and two runs with the same settings gave different text. After we switched to `sampler_seed`, two runs with the same settings gave the same text.

### Compare two settings

The wild file keeps the same request and seed. It raises the temperature to 1.25, the top-p to 0.95, and the repetition penalty to 1.1, and it sets top-k to 0. Run it with:

```bash
python3 story.py --settings story_settings_wild.json
```

Our output began like this:

> A taut line that bore secrets woven into blue thread,
> The mail piece it hid from cruel years and harsh hide.

The model stayed in verse for a few lines, then the words fell apart. It is a useful way to see what high temperature does on a small model. We did not test lower temperatures in this run.

## Step 9: How long it took

We timed four runs of the final script on the test machine, with the GPU off (`offloaded 0/29 layers to GPU`). Each timing starts when the script sends the request and ends when the reply arrives. It includes the prompt, so the tokens per second figure is end to end.

| Run | Settings | New tokens | Wall time (s) | Tokens per second |
| --- | --- | --- | --- | --- |
| balanced, first | `story_settings.json` | 400 | 25.89 | 15.45 |
| balanced, second | `story_settings.json` | 400 | 32.24 | 12.41 |
| wild, first | `story_settings_wild.json` | 201 | 7.69 | 26.14 |
| wild, second | `story_settings_wild.json` | 201 | 8.56 | 23.47 |

The two balanced runs produced the same text, but their times differed by about 6 seconds. We did not find the cause. Treat these numbers as one machine's results, not a benchmark. A full 400-token story took between about 26 and 32 seconds in our runs. The wild story stopped at 201 tokens. We did not check why it stopped early.

No GPU was used for these runs. We did not test a GPU, so we cannot say how much faster one would be.

## Troubleshooting

**`URLError: Connection refused`.** The server is not running on the address the script uses. Start the server from Step 4, or set `KOBOLD_URL` in `.env` to the right address. Our test with a wrong port printed this:

```
urllib.error.URLError: <urlopen error [Errno 61] Connection refused>
```

**The story repeats or drifts.** Try a lower `temperature`. In our runs the balanced file at 0.8 stayed on topic, and the wild file at 1.25 did not.

**The server uses the GPU.** Check the startup log for `offloaded 0/29 layers to GPU`. If it says otherwise, make sure you passed both `--usecpu` and `--gpulayers 0`.

## Keys

This tutorial needs no key. If you later add a hosted model, put its key in `.env` and read it from the environment. Never put a key in front-end code, where anyone can read it.

## What this tutorial does not cover

- We did not test the browser editor for writing a story. We only checked the start screen.
- We did not test Windows, Linux, or any GPU.
- We did not install the older KoboldAI-Client project. Its own README says it is no longer maintained and does not run modern models. The current project is KoboldCpp.
- We tested one model. Other small models will change the results.

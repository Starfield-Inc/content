---
title: Make a Text-to-Image App in Colab with SD-Turbo
slug: colab-sd-turbo-text-to-image
description: Load an open text-to-image model with Hugging Face diffusers, make a picture from a text prompt in a Colab notebook, and save the notebook and the image.
---

# Make a Text-to-Image App in Colab with SD-Turbo

In this tutorial, you load an open image model in a Google Colab notebook. You type a text prompt. The model makes a picture, and the notebook saves it as a PNG file.

The app is one notebook with a few short code cells. You need no server and no paid API key.

> **Status of this draft:** the code ran from start to finish on a Mac with a CPU only. The Colab steps have not run yet, because the test machine has no Google sign-in and no GPU. Check the Colab steps before you publish.

## What you need

- A Google account, to use Colab.
- A GPU runtime in Colab. The code also runs on a CPU, but more slowly.
- About 2.4 GB of free space for the model files. The first run downloads them.

## Step 1: Check the model licence

The model is [`stabilityai/sd-turbo`](https://huggingface.co/stabilityai/sd-turbo), a distilled Stable Diffusion model from Stability AI. The model card links to the Stability AI Community License.

The licence allows research and non-commercial use for free. It also allows commercial use by people and organisations with annual revenue under US$1,000,000. Read the licence before you use the output in a product.

You do not need a Hugging Face account or a token for this model. It is not gated.

## Step 2: Open a notebook and choose a GPU

Open [colab.research.google.com](https://colab.research.google.com) and create a new notebook. Change the runtime type to a GPU.

## Step 3: Install the pinned packages

Paste this into the first cell and run it. The versions are pinned, so the notebook installs the same packages each time.

```python
%pip install -q "diffusers[torch]==0.43.0" "transformers==5.25.1" "accelerate==1.16.0"
```

## Step 4: Load the model

Put this in the next cell. The first run downloads the model, which takes a while. Later runs load from the cache.

```python
import time

import torch
from diffusers import AutoPipelineForText2Image

MODEL_ID = "stabilityai/sd-turbo"

if torch.cuda.is_available():
    device, dtype = "cuda", torch.float16
else:
    device, dtype = "cpu", torch.float32  # runs without a GPU, but more slowly

print(f"device={device} dtype={dtype}")

start = time.perf_counter()
pipe = AutoPipelineForText2Image.from_pretrained(MODEL_ID, dtype=dtype, variant="fp16").to(device)
print(f"model loaded in {time.perf_counter() - start:.1f} s")
```

The code picks the GPU when one is present. The `variant="fp16"` argument loads the smaller half-precision files. The current diffusers docs use `dtype=` for this argument. The model card shows an older `torch_dtype=` form, so use `dtype=` in new code.

## Step 5: Write a generate function

This function takes a prompt and returns one image. It also returns the time the call took.

```python
def generate(prompt, seed=0, size=512):
    """Return one PIL image and the seconds it took. SD-Turbo needs a single step."""
    generator = torch.Generator(device="cpu").manual_seed(seed)
    start = time.perf_counter()
    image = pipe(
        prompt=prompt,
        num_inference_steps=1,
        guidance_scale=0.0,  # SD-Turbo does not use guidance
        height=size,
        width=size,
        generator=generator,
    ).images[0]
    return image, time.perf_counter() - start
```

SD-Turbo makes a good image in one step, so `num_inference_steps=1` is enough. The `seed` fixes the random starting noise. The same prompt and seed give the same picture.

## Step 6: Make a picture and save it

This cell makes one image, saves it to an `outputs` folder, and shows it.

```python
from pathlib import Path

out_dir = Path("outputs")
out_dir.mkdir(exist_ok=True)

prompt = "a lighthouse on a rocky coast at dawn, soft fog, oil painting"
image, seconds = generate(prompt, seed=42)
path = out_dir / "lighthouse.png"
image.save(path)
print(f"saved {path} in {seconds:.1f} s on {device}")
image
```

Open the file browser on the left side of Colab to download `outputs/lighthouse.png`.

## Step 7: Try your own prompts

Change `prompt` to describe a new scene. Change `seed` to get a new picture from the same prompt. Keep `size` at 512. The model card says the model works best at 512 by 512 pixels.

## Limits to know

- The model card says the model cannot render legible text.
- Faces and people may not come out well.
- The model card says the image autoencoder is lossy, so fine detail can come out soft.
- The pipeline loads without a safety checker. The diffusers run prints a warning about this. If you show generated images to other people, add your own content check.

## Keep keys out of the code

This notebook needs no key. If you switch to a gated model later, create a Hugging Face token. Store it in a Colab secret or in an environment variable, and do not paste it into a cell you share. In a real app, keep keys on the server. Never put them in front-end code. Ship a `.env.example` file with placeholder values, not the real key.

## Run the same code on your own computer

The project folder includes a pinned `requirements.txt` and the notebook. To run it on a CPU:

```bash
uv venv --python 3.12 .venv
source .venv/bin/activate
uv pip install -r requirements.txt
jupyter nbconvert --to notebook --execute colab_image_generator.ipynb
```

On the test Mac, the first run took about 27 minutes, most of it the download. After that, one image took about 8 to 20 seconds on the CPU.

## The result

This picture came from the notebook, run on a CPU with seed 42.

![A foggy rocky coast at dawn, painted in an oil style, with a small lighthouse tower on the rocks](images/lighthouse-cpu-sd-turbo.png)

The prompt asked for a lighthouse. The tower in the picture is small, so the prompt is only partly met. Try a different seed or a longer prompt to change the result.

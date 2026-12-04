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

{{shot:11-scene|Lantern Run in Chrome: a pixel art night skyline with lit windows, dark slate rooftops, a hooded courier running right toward a brass lantern, the label music night-loop.wav (loop) and a subtitle from the lamplighter}}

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

{{file:requirements.txt}}

The last line is the small English spaCy model. Kokoro's text front end (misaki) downloads it with pip the first time it runs if it is missing. Listing it here makes the install happen at install time instead of in the middle of your first voice line.

{{cmd:01-python}}

{{shot:01-python|Terminal output of uv pip install: mflux 0.24.0, mlx 0.32.5, kokoro 0.9.4, torch 2.15.0, spaCy 3.8.18 and the English model}}

Now ACE-Step 1.5. The commit is pinned, because the project changes often.

{{cmd:02-ace-install}}

{{shot:02-ace-install|Terminal output: acestep ok, torch 2.10.0, MPS available True}}

The game uses Phaser 3, Vite and Playwright. Playwright drives your installed Google Chrome, so it does not download a browser.

{{file:game/package.json}}

{{cmd:03-node}}

{{shot:03-node|Terminal output of npm install listing phaser 3.90.0, playwright 1.65.2 and vite 8.4.1}}

## Step 2: Start the asset log

Write down the licence before you make the first file, not after the game is done. `check_models.py` reads each model's licence and current revision from its Hugging Face page, and prints every line of the model card that mentions commercial use, so you read the model maker's own words.

{{file:scripts/check_models.py}}

{{cmd:04-licences}}

{{shot:04-licences|Terminal output: FLUX.2 klein 4B 4-bit, Apache 2.0, 4.6 GB, based on the official Apache 2.0 repository of 23.7 GB; Kokoro-82M, Apache 2.0; ACE-Step 1.5, MIT, 6.3 of 10.1 GB; Z-Image-Turbo not used, 32.9 GB; with the card lines about commercial use}}

What the cards say, in their own words:

- **FLUX.2 [klein] 4B:** "Open weights available for commercial use under the Apache 2.0 license." The 4-bit copy used here is a conversion by the mlx-community organisation, also tagged Apache 2.0. The card also lists out-of-scope uses and recommends content filters.
- **Kokoro-82M:** "This is an Apache-licensed model, and Kokoro has been deployed in numerous projects and commercial APIs."
- **ACE-Step 1.5:** "You can strictly use the generated music for commercial ..." (the script shortens long lines; open the card for the full sentence).

A licence covers the model. None of these cards says who owns the copyright in what you make with it, and that depends on where you live. If you plan to sell the game, ask someone who knows the law where you are. This tutorial is not legal advice.

The log itself is one small module. Every generator calls `log_asset()` with the file, the model, the revision, the prompt and the settings. Running a generator twice replaces the entry instead of adding a second one.

{{file:scripts/asset_log.py}}

## Step 3: Make sprites and textures

### What a mistake looks like: asking for a transparent background

A game sprite needs a transparent background. The obvious prompt is "transparent background". Try it:

{{cmd:05-sprite-mistake}}

{{shot:05-sprite-mistake|Terminal output: 512x512 RGB image, 0% transparent pixels, top-left pixel 233 233 233, and the message that the model painted a background}}

The script exits with code 1 on purpose. The image is RGB, so it has no alpha channel at all, and 0% of its pixels are transparent. An image model makes colours, not transparency. Here it painted a light grey checkerboard, the pattern image editors use to show transparency. You can see it on the left in the next screenshot.

### The fix: a flat colour you can cut out

Ask for a flat magenta background, a colour that is not in the character, then cut it out. `cut_out()` takes the median colour of the border as the key, makes every pixel near it transparent, also removes pinkish shadows and edges, trims the empty space and scales the sprite down.

{{file:scripts/make_sprites.py}}

The script calls the `mflux-generate-flux2` command once per image. Each call loads the model again, which keeps the memory low between images. FLUX.2 [klein] is distilled for 4 steps. 512 by 512 pixels is enough for a sprite that ends up 192 pixels tall.

{{cmd:06-sprites}}

{{shot:06-sprites|Terminal output: four images, 18 to 21 seconds each, peak memory 3.02 to 3.08 GB, courier 146x192 and 46 percent transparent, lantern 72x112 and 23 percent transparent}}

Each image took 17.9 to 21.3 seconds, model loading included, and the peak MLX memory was 3.02 GB for the 512 by 512 images and 3.08 GB for the 768 by 432 skyline. The key colours it found, (252, 11, 140) and (255, 16, 189), are not pure magenta, which is why the script samples the border instead of assuming (255, 0, 255).

Look at the results on a checkerboard. Any background the cut missed shows up as a solid patch.

{{cmd:07-sprite-view}}

{{shot:07-sprite-view|Chrome screenshot on a grey checkerboard: the transparent-background attempt with its painted checkerboard, the cut-out courier and lantern, the rooftop tile texture and the night skyline}}

The first image is the mistake from above: its "transparency" is painted. The courier and lantern have real transparent edges. The lantern keeps a thin pink rim where its glow blended with the background. For a hackathon that is fine. For a finished game, touch it up or pick a key colour further from the object's own colours.

## Step 4: Make the voice lines

Kokoro takes a voice name and an accent code (`a` for American English, `b` for British English). The script also writes `voice/lines.json`, which the game reads for subtitles, so the text on screen and the text spoken come from one place.

{{file:scripts/make_voices.py}}

{{cmd:08-voices}}

{{shot:08-voices|Terminal output: Kokoro loaded in 5.5 seconds, three lines of 5.08, 2.58 and 3.42 seconds at 24000 Hz, each made in about a second}}

Loading the two accents took 5.5 seconds. After that each line took 0.8 to 1.1 seconds on the CPU, for 2.58 to 5.08 seconds of speech at 24000 Hz. That is fast enough to regenerate every line whenever you change the script.

## Step 5: Make a music loop

Two details make this script longer than a plain "generate" call.

- **Checkpoints.** ACE-Step expects its models in one checkpoints folder, and it overwrites its model code files there when they differ from its own. `link_checkpoints()` makes that folder with symlinks to the weights in the Hugging Face cache and real copies of the small files, so ACE-Step never writes into the shared cache. ACE-Step's start-up check also wants the 1.7B language model, which this script never loads, so the script skips that check instead of downloading the rest of the 10.1 GB repository.
- **The loop.** A game loop must restart without a click or a jump in the beat. The script generates 30 seconds at 90 beats per minute, keeps 8 whole bars starting after the first bar, and blends the 80 ms that came right after the cut into the start, so the end flows into the beginning.

{{file:scripts/make_music.py}}

{{cmd:09-music}}

{{shot:09-music|Terminal output: ACE-Step loaded in 119.1 s, 30 s generated in 128.8 s, 8 bars at 90 BPM = 21.33 s at 48000 Hz, seam jump 0.047 before and 0.007 after, peak MLX memory 11.1 GB, then two warnings and the diffusion progress bar}}

The numbers to read:

- Loading took 119.1 seconds and generating took 128.8 seconds. In the progress bar the first of the 8 diffusion steps took about 40 seconds and the later ones a few seconds each. This tutorial did not measure why the first step is slow.
- Peak MLX memory was 11.1 GB, and the process itself peaked at 5.2 GB. On a 16 GB Mac this fits, but close other large apps first. The image model needed about 3 GB.
- The loop is 21.33 seconds, exactly 8 bars at 90 BPM, at 48000 Hz in stereo. The jump in sample value from the last frame to the first frame fell from 0.047 to 0.007 after the blend.
- The two warnings are expected. `bitsandbytes` is only used for training. The "model code mismatch" warning is ACE-Step copying its newer model code into the checkpoints folder, which is the reason for `link_checkpoints()`.

The cut assumes the model kept to 90 BPM and started on the beat. It did not have to, and your ear is the final check. Play the file on repeat before you ship it.

## Step 6: Synthesise the sound effects

Jumps, pickups and landings are short and change often while you tune a game, so they are code. Each effect is a recipe: a source (an oscillator wave or noise), a pitch move and a volume envelope. `renderSfx()` renders an effect offline, so you can measure it without speakers.

{{file:game/src/sfx.js}}

A small page renders all four effects, draws their waveforms and has a button to play each one.

{{file:game/src/sfx-lab.js}}

`play.mjs` builds the game with Vite, serves it on port 5144, opens the pages in Chrome with Playwright and prints what each page reports.

{{file:game/scripts/play.mjs}}

{{cmd:10-sfx}}

{{shot:10-sfx|Chrome screenshot: four sound effects with waveforms, jump 0.21 s, pickup 0.23 s with two notes, land 0.17 s of filtered noise, fall 0.5 s, all at 44100 Hz}}

The four effects last 0.17 to 0.5 seconds at 44100 Hz, with peaks between 0.19 and 0.348. You can see the shapes: two separate notes for the pickup, a short burst of filtered noise for the landing, and a long falling sweep for the fall.

## Step 7: Load everything into Lantern Run

The scene loads the four images, the music and the voice lines listed in `lines.json`. Sound starts on the first key press, because Chrome does not let a page play sound before the player does something. Every sound the scene starts goes into `window.__played`, with the audio clock time, the audio context state and the output level 300 ms later. An `AnalyserNode` on Phaser's main volume node measures that level.

{{file:game/src/main.js}}

{{cmd:11-scene}}

{{out:11-scene}}

Read the log from the top:

- **Loaded.** The sprites have the sizes from Step 3. Chrome decoded the music and voices at the audio context's rate, 44100 Hz, so the files' 48000 and 24000 Hz do not matter to the game. The durations match: 21.33 seconds for the music, 5.07 and 3.42 seconds for the voice lines.
- **Played.** The music and the lamplighter's line started at audio time 0.00, while the context was still `suspended`. Chrome resumes it after the key press, and both sounds start once it does. Then the landings and jumps, the pickup sound and the dispatcher's line when the courier reached the lantern. In this run all 11 events had sound at the output 300 ms later. In the replay the context took longer to resume, and the first 3 events read 0, so the level check alone is not proof. The end status is.
- **At the end.** The audio context was running, and the music's position equalled the audio clock, so the music had played from the start without a stop, on loop.

Timings and levels change from run to run. The kinds of events and the order do not.

## Step 8: Check the asset log

The last check compares the log with the files the game ships. It fails if a file has no entry, if an entry points at a missing file, or if a file changed after it was logged, for example after you edited a sprite by hand.

{{cmd:12-asset-log}}

{{shot:12-asset-log|Terminal output: eight files with model, revision, licence and date, the sound effects as your own code, and shipped files 8, logged files 8, problems 0}}

It also writes `asset-log/ASSET_LOG.md`. Put it in your game's repository next to your credits:

{{file:asset-log/ASSET_LOG.md}}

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

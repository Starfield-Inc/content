---
title: Stream voice to Gemini Live with FastAPI
slug: stream-voice-to-gemini-live-with-fastapi
description: Build a small FastAPI relay that sends microphone audio to a Gemini Live session, plays the spoken reply, and shows the transcript.
---

# Stream voice to Gemini Live with FastAPI

This tutorial builds a small FastAPI server that sits between a browser page and the Gemini Live API. The browser sends audio from the microphone. The server forwards it to a live Gemini session, then sends back the model's spoken reply and a transcript of both sides of the conversation.

You will also write a test client. It streams a WAV file to the server the way a microphone would, and it saves the reply as a WAV file. That lets you check the whole path without a microphone.

The code is in the `project/` folder next to this article.

## What you need

- Python 3.14 and [uv](https://docs.astral.sh/uv/).
- A Gemini API key from Google AI Studio.
- A basic FastAPI app. You should know routes and how to run `uvicorn`.

You do not need experience with streaming models. This article explains the new parts.

## How a Live session differs from a normal API call

A normal API call sends one request and gets one response. A Live session is a WebSocket that stays open. Audio flows in small pieces in both directions while the session is open. The model listens for the end of the user's speech, then starts its reply. You receive reply audio and transcript pieces as they arrive.

The audio format is fixed and raw. The Live API overview lists these formats:

- Input: raw 16-bit little-endian PCM, 16 kHz, mono.
- Output: raw 16-bit little-endian PCM, 24 kHz, mono.

Raw means there is no WAV header and no compression. Your code must send and read exactly these bytes.

## Choose the model

The Gemini models page lists `gemini-4-live` as the Live model. Its model page marks the model ID as Stable. This tutorial uses that ID. Check the model list again before you ship, because model IDs change.

## Set up the project

Create the project and add the dependencies:

```bash
uv init --bare --python 3.14 voice-agent-gemini-live-fastapi
cd voice-agent-gemini-live-fastapi
uv add google-genai fastapi uvicorn websockets
```

The versions used for this tutorial are google-genai 3.7.0, FastAPI 0.165.1, uvicorn 0.55.0, and websockets 17.4, on Python 3.14.6. `uv add` writes the exact versions into `uv.lock`.

The layout is small:

```text
project/
  app.py              the FastAPI server and the Live relay
  static/index.html   the page
  static/app.js       microphone, playback, and transcript code
  static/pcm-worklet.js  converts microphone samples to PCM
  test_client.py      streams a WAV file and saves the reply
  .env.example        the key name, with no key
  .gitignore          keeps .env and .venv out of git
```

## Keep the key on the server

Create a `.env` file from the example and put your key in it:

```text
GEMINI_API_KEY=your-key-here
```

Keep the key in an environment variable on the server. Never put it in front-end code. Anything in a browser page is public, and anyone who opens the page can read it. In this design the page talks only to your server, and the server holds the key. For a production app that lets browsers connect straight to Gemini, Google recommends ephemeral tokens instead of API keys. That is outside this tutorial.

Add `.env` and `.venv/` to `.gitignore` so the key never reaches your repository.

## The server

`app.py` does four jobs: it creates the Gemini client, sets the session config, opens a Live session for each browser connection, and runs two loops that relay data in each direction.

```python
"""FastAPI relay between a browser page and a Gemini Live session.

The browser sends raw 16 kHz PCM audio over /ws. This server forwards it to
the Gemini Live API and sends back the model's 24 kHz PCM audio and the
transcripts of both sides of the conversation.
"""

import asyncio
import json
import os
from pathlib import Path

from fastapi import FastAPI, WebSocket
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from google import genai
from google.genai import types

MODEL = "gemini-4-live"
STATIC_DIR = Path(__file__).parent / "static"

if not os.environ.get("GEMINI_API_KEY"):
    raise RuntimeError("GEMINI_API_KEY is not set. Put it in .env and start with --env-file.")

client = genai.Client(http_options={"api_version": "v1beta"})

LIVE_CONFIG = {
    "response_modalities": ["AUDIO"],
    "system_instruction": "You are a friendly voice assistant. Answer in one or two short sentences.",
    "speech_config": {"voice_config": {"prebuilt_voice_config": {"voice_name": "Kore"}}},
    "input_audio_transcription": {},
    "output_audio_transcription": {},
}

app = FastAPI()
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")


@app.get("/")
async def index():
    return FileResponse(STATIC_DIR / "index.html")


async def send_json(browser: WebSocket, event: dict) -> None:
    await browser.send_text(json.dumps(event))


async def forward_audio(browser: WebSocket, session) -> None:
    """Browser to Gemini: audio chunks as bytes, and an 'end' control message."""
    while True:
        message = await browser.receive()
        if message["type"] == "websocket.disconnect":
            return
        if message.get("bytes"):
            await session.send_realtime_input(
                audio=types.Blob(data=message["bytes"], mime_type="audio/pcm;rate=16000")
            )
        elif message.get("text") and json.loads(message["text"]).get("type") == "end":
            await session.send_realtime_input(audio_stream_end=True)


async def forward_replies(browser: WebSocket, session) -> None:
    """Gemini to browser: reply audio as bytes, and transcripts and turn events as JSON."""
    while True:
        # receive() yields one turn at a time, so loop to get the next turn.
        async for response in session.receive():
            content = response.server_content
            if content is None:
                continue
            if content.model_turn:
                for part in content.model_turn.parts or []:
                    if part.inline_data and part.inline_data.data:
                        await browser.send_bytes(part.inline_data.data)
            if content.input_transcription and content.input_transcription.text:
                await send_json(browser, {"type": "transcript", "role": "user",
                                          "text": content.input_transcription.text})
            if content.output_transcription and content.output_transcription.text:
                await send_json(browser, {"type": "transcript", "role": "model",
                                          "text": content.output_transcription.text})
            if content.interrupted:
                await send_json(browser, {"type": "interrupted"})
            if content.turn_complete:
                await send_json(browser, {"type": "turn_complete"})


@app.websocket("/ws")
async def relay(browser: WebSocket):
    await browser.accept()
    try:
        async with client.aio.live.connect(model=MODEL, config=LIVE_CONFIG) as session:
            tasks = {
                asyncio.create_task(forward_audio(browser, session)),
                asyncio.create_task(forward_replies(browser, session)),
            }
            done, pending = await asyncio.wait(tasks, return_when=asyncio.FIRST_COMPLETED)
            for task in pending:
                task.cancel()
            for task in done:
                task.result()  # re-raises an error from either side
    except Exception as exc:  # report the failure to the page; returning closes the socket
        try:
            await send_json(browser, {"type": "error", "message": str(exc)})
        except Exception:
            pass  # the browser already went away
```

Here is what matters in this file.

**The config.** `response_modalities` asks for audio replies. The two `*_audio_transcription` settings turn on transcripts for both the user's speech and the model's speech. The `speech_config` picks a prebuilt voice. `Kore` is one of the voices named in the Live capabilities guide.

**Two loops, one session.** `forward_audio` reads from the browser and writes to the session. `forward_replies` reads from the session and writes to the browser. They run at the same time. When one ends, for example because the browser disconnected, the other is cancelled.

**The outer loop in `forward_replies`.** The SDK's `session.receive()` yields messages until one turn is complete, then stops. The `while True` loop starts it again for the next turn.

**The end message.** The browser sends `{"type": "end"}` when the user presses Stop. The server passes that on as `audio_stream_end=True`, which tells the model the audio has finished.

## The browser page

The page has one button. When you press Start, it asks for the microphone, opens `/ws`, and sends the microphone audio as binary frames. Press Stop, and the page sends the end message. Reply audio comes back as binary frames, and transcripts come back as JSON.

The microphone code uses an AudioWorklet. The browser runs it on the audio thread, and it converts each block of samples to 16-bit PCM:

```javascript
// static/pcm-worklet.js
class PcmCapture extends AudioWorkletProcessor {
  process(inputs) {
    const input = inputs[0][0];
    if (input) {
      const pcm = new Int16Array(input.length);
      for (let i = 0; i < input.length; i++) {
        const s = Math.max(-1, Math.min(1, input[i]));
        pcm[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
      }
      this.port.postMessage(pcm.buffer, [pcm.buffer]);
    }
    return true;
  }
}

registerProcessor("pcm-capture", PcmCapture);
```

The page creates its capture context at 16 kHz and its playback context at 24 kHz, so the browser does the resampling. `static/app.js` handles the rest: it sends each captured block to the socket, plays each binary reply at 24 kHz, and adds each transcript piece to the current line for that speaker. `static/index.html` holds the layout and the styles. Both light and dark themes use CSS variables.

The three page files total about 230 lines. Read them in `static/` for the details.

## Run the server

Start the server and load the key from `.env`:

```bash
uv run --env-file .env uvicorn app:app --port 8000
```

Open `http://127.0.0.1:8000/` and press Start to speak to the model with your microphone.

If `GEMINI_API_KEY` is missing, the server stops at startup with this message:

```text
RuntimeError: GEMINI_API_KEY is not set. Put it in .env and start with --env-file.
```

## Test without a microphone

The test client sends a file instead of a microphone. The input must be a mono, 16-bit, 16 kHz WAV file. On macOS you can make one with `say` and `afconvert`:

```bash
say -o speech.aiff "What is the capital of France? Please answer in one sentence."
afconvert -f WAVE -d LEI16@16000 -c 1 speech.aiff speech.wav
```

Then run the client against the running server:

```bash
uv run python test_client.py speech.wav --out-dir run-1
```

The client sends 100 ms of audio at a time, and it waits 100 ms between chunks, so the audio arrives at about real-time speed. After the file it sends 1.5 seconds of silence so the model can hear the end of the speech. It prints each event, then writes three files to the output folder: `reply.wav` (24 kHz), `events.jsonl`, and `transcript.txt`.

The run we saved printed this:

```text
{"type": "transcript", "role": "user", "text": "What is the capital of France? Please answer in one sentence."}
{"type": "transcript", "role": "model", "text": "The capital of "}
{"type": "transcript", "role": "model", "text": "France is Paris."}
{"type": "turn_complete"}
reply audio bytes: 102242 (2.13 s at 24 kHz)
```

The saved `reply.wav` is a 24 kHz, mono, 16-bit file of 2.13 seconds, so you can play it to hear the answer.

The page run used the same server. Its transcript after the run is shown below. The WAV file replaced the microphone for this run, so the page's capture code did not run.

![Transcript in the page after a test run](images/page-transcript.png)

## Two bugs we found while testing

The first run exposed two problems, both fixed in the code above.

**A traceback when the browser left early.** The first version of the relay closed the browser socket in a `finally` block. The browser had already disconnected, so the close raised an error and the server logged a traceback. The fix is to let the handler return. FastAPI closes the socket for you, and the error path catches failures on a closed socket.

**A crash on a bad key.** We started a second server with a wrong key. The relay sent the error to the client, then closed the socket. The first test client did not expect the socket to close while it still had audio to send, so it crashed. The client now treats a closed socket as the end of the audio, and it still reads the error event. The output was:

```text
server closed the connection while audio was still being sent
{"type": "error", "message": "1007 None. API key not valid. Please pass a valid API key."}
reply audio bytes: 0 (0.00 s at 24 kHz)
```

## What was run and what was not

What we ran, on macOS with Python 3.14.6:

- The server starts with the key from `.env`, and the index page loads.
- The test client streams a 3.8-second speech file, and Gemini answers in audio and text. The transcript and a 24 kHz reply WAV were saved.
- A wrong key produces an error message at the client, and a missing key stops the server at startup.
- The page was loaded in a browser and screenshotted. A WAV file was sent through the page's own WebSocket and handlers, and the page showed the transcript.

What we did not run:

- The real microphone. Nothing in this tutorial has been tested with a live microphone. The capture code is written from the Live API docs, but no one has spoken into it in a browser yet. Check that step yourself.
- Hearing the reply. The page received the reply audio, but we did not listen to playback in the browser.
- Latency and accuracy. We did not measure either, so this article makes no claims about them.

## Check it yourself

1. Run `uv run --env-file .env uvicorn app:app --port 8000`.
2. Run the test client on a 16 kHz WAV file and listen to `reply.wav`.
3. Open the page, allow the microphone, and speak. Press Stop and wait for the reply.

If step 3 fails, check the browser console and the server log first. The server logs each connection, and it sends any Gemini error to the page as an `error` event.

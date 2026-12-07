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

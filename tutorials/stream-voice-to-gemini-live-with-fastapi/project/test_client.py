"""Test client: stream a WAV file to the relay like a microphone, then save the reply.

The input must be a mono, 16-bit, 16 kHz WAV file. The reply is saved as a
mono, 16-bit, 24 kHz WAV file, the same format the model sends.

Usage, with the server running on port 8000:

    uv run python test_client.py speech.wav --out-dir ../evidence/run-1
"""

import argparse
import asyncio
import json
import wave
from pathlib import Path

import websockets

RATE_IN = 16000
RATE_OUT = 24000
CHUNK_MS = 100          # send 100 ms at a time, paced like a live microphone
SILENCE_SECONDS = 1.5   # trailing silence so the model hears the end of the speech
TURN_TIMEOUT_SECONDS = 60


async def run(url: str, speech: bytes) -> tuple[bytearray, list[dict]]:
    chunk_bytes = RATE_IN * 2 * CHUNK_MS // 1000
    audio = speech + bytes(int(RATE_IN * 2 * SILENCE_SECONDS))
    reply = bytearray()
    events: list[dict] = []

    async with websockets.connect(url, max_size=None) as ws:
        try:
            for start in range(0, len(audio), chunk_bytes):
                await ws.send(audio[start:start + chunk_bytes])
                await asyncio.sleep(CHUNK_MS / 1000)
            await ws.send(json.dumps({"type": "end"}))
        except websockets.ConnectionClosed:
            print("server closed the connection while audio was still being sent")

        async def read_until_turn_end() -> None:
            async for message in ws:
                if isinstance(message, bytes):
                    reply.extend(message)
                    continue
                event = json.loads(message)
                events.append(event)
                print(json.dumps(event, ensure_ascii=False))
                if event["type"] in ("turn_complete", "error"):
                    return

        try:
            await asyncio.wait_for(read_until_turn_end(), TURN_TIMEOUT_SECONDS)
        except websockets.ConnectionClosed:
            print("server closed the connection")
    return reply, events


def save_outputs(out_dir: Path, reply: bytearray, events: list[dict]) -> None:
    with wave.open(str(out_dir / "reply.wav"), "wb") as wav:
        wav.setnchannels(1)
        wav.setsampwidth(2)
        wav.setframerate(RATE_OUT)
        wav.writeframes(bytes(reply))

    with open(out_dir / "events.jsonl", "w", encoding="utf-8") as f:
        for event in events:
            f.write(json.dumps(event, ensure_ascii=False) + "\n")

    # Join the transcript pieces into one line per speaker turn.
    lines: list[tuple[str, str]] = []
    for event in events:
        if event["type"] != "transcript":
            continue
        if lines and lines[-1][0] == event["role"]:
            lines[-1] = (event["role"], lines[-1][1] + event["text"])
        else:
            lines.append((event["role"], event["text"]))
    with open(out_dir / "transcript.txt", "w", encoding="utf-8") as f:
        for role, text in lines:
            f.write(f"{role}: {text}\n")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("wav", type=Path)
    parser.add_argument("--url", default="ws://127.0.0.1:8000/ws")
    parser.add_argument("--out-dir", type=Path, default=Path("evidence"))
    args = parser.parse_args()

    with wave.open(str(args.wav), "rb") as wav:
        if (wav.getnchannels(), wav.getsampwidth(), wav.getframerate()) != (1, 2, RATE_IN):
            raise SystemExit("Input must be a mono, 16-bit, 16 kHz WAV file.")
        speech = wav.readframes(wav.getnframes())

    args.out_dir.mkdir(parents=True, exist_ok=True)
    reply, events = asyncio.run(run(args.url, speech))
    save_outputs(args.out_dir, reply, events)
    print(f"reply audio bytes: {len(reply)} ({len(reply) / (RATE_OUT * 2):.2f} s at 24 kHz)")


if __name__ == "__main__":
    main()

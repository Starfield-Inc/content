"""Narrate chosen Minecraft server log events with ElevenLabs text to speech.

The bridge reads a server log as it grows, matches a short allowlist of
events, and turns each match into one fixed sentence. Player chat is never
read, and speech is only generated when you pass --speak.
"""

from __future__ import annotations

import argparse
import os
import re
import sys
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Callable, Iterable, Optional

# Vanilla server log line: [12:00:00] [Server thread/INFO]: message
LOG_LINE = re.compile(r"^\[(?P<time>\d{2}:\d{2}:\d{2})\] \[(?P<thread>[^\]]+)\]: (?P<msg>.*)$")

# Player names are 3 to 16 word characters. Nothing else from the log is
# copied into speech, so a player cannot type text that the voice reads.
PLAYER = r"(?P<player>\w{3,16})"

RULES: list[tuple[str, re.Pattern[str], str]] = [
    ("join", re.compile(rf"^{PLAYER} joined the game$"), "{player} has entered the world"),
    ("leave", re.compile(rf"^{PLAYER} left the game$"), "{player} has left the world"),
    (
        "advancement",
        re.compile(rf"^{PLAYER} has made the advancement \[(?P<adv>[\w'! -]{{1,60}})\]$"),
        "{player} unlocked {adv}",
    ),
    (
        "death",
        re.compile(rf"^{PLAYER} (?:was slain by|was shot by|fell from|drowned|starved to death)\b.*$"),
        "{player} did not survive that one",
    ),
]

MAX_CHARS = 120


@dataclass(frozen=True)
class Narration:
    kind: str
    text: str


def narrate_message(msg: str) -> Optional[Narration]:
    """Return the sentence to speak for one log message, or None."""
    for kind, pattern, template in RULES:
        match = pattern.match(msg)
        if match:
            text = template.format(**match.groupdict())[:MAX_CHARS]
            return Narration(kind, text if text.endswith(("!", ".")) else text + ".")
    return None


def narrate_line(line: str) -> Optional[Narration]:
    """Return a narration for one raw log line, or None if it is not chosen."""
    match = LOG_LINE.match(line.rstrip("\r\n"))
    if not match:
        return None
    return narrate_message(match.group("msg"))


class Narrator:
    """Applies a cooldown and a clip cap so one busy server cannot run up a bill."""

    def __init__(self, speak: Callable[[Narration], None], min_gap: float, max_clips: int,
                 clock: Callable[[], float] = time.monotonic) -> None:
        self._speak = speak
        self._min_gap = min_gap
        self._max_clips = max_clips
        self._clock = clock
        self._last: Optional[float] = None
        self.spoken = 0

    def handle(self, narration: Narration) -> bool:
        """Speak the narration if the cooldown and cap allow it. Return True if spoken."""
        if self.spoken >= self._max_clips:
            return False
        now = self._clock()
        if self._last is not None and now - self._last < self._min_gap:
            return False
        self._last = now
        self.spoken += 1
        self._speak(narration)
        return True


def read_new_lines(path: Path, offset: int) -> tuple[list[str], int]:
    """Return complete lines written after offset, and the new offset.

    A log that shrank (server restart or rotation) is read from the start.
    """
    size = path.stat().st_size
    if size < offset:
        offset = 0
    if size == offset:
        return [], offset
    with path.open("rb") as handle:
        handle.seek(offset)
        data = handle.read()
    last_newline = data.rfind(b"\n")
    if last_newline == -1:
        return [], offset
    complete = data[: last_newline + 1]
    return complete.decode("utf-8", errors="replace").splitlines(), offset + len(complete)


def follow(path: Path, handle_line: Callable[[str], None], *, once: bool, from_start: bool,
           poll: float = 0.5) -> None:
    offset = 0 if from_start else path.stat().st_size
    while True:
        lines, offset = read_new_lines(path, offset)
        for line in lines:
            handle_line(line)
        if once:
            return
        time.sleep(poll)


def synthesize(client, voice_id: str, model_id: str, text: str, out_path: Path) -> None:
    """Call ElevenLabs text to speech and write the MP3 bytes to out_path."""
    audio: Iterable[bytes] = client.text_to_speech.convert(
        voice_id=voice_id,
        text=text,
        model_id=model_id,
        output_format="mp3_44100_128",
    )
    out_path.parent.mkdir(parents=True, exist_ok=True)
    with out_path.open("wb") as handle:
        for chunk in audio:
            handle.write(chunk)


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("log", type=Path, help="server log file, for example logs/latest.log")
    parser.add_argument("--speak", action="store_true",
                        help="call ElevenLabs and write MP3 files (default: print only)")
    parser.add_argument("--out", type=Path, default=Path("out"), help="folder for MP3 files")
    parser.add_argument("--voice-id", default=os.environ.get("ELEVENLABS_VOICE_ID", ""))
    parser.add_argument("--model-id", default="eleven_multilingual_v2")
    parser.add_argument("--min-gap", type=float, default=5.0, help="seconds between clips")
    parser.add_argument("--max-clips", type=int, default=20, help="stop after this many clips")
    parser.add_argument("--once", action="store_true", help="read the file once and exit")
    parser.add_argument("--from-start", action="store_true", help="read existing lines too")
    return parser


def main(argv: Optional[list[str]] = None) -> int:
    args = build_parser().parse_args(argv)
    if not args.log.is_file():
        print(f"log file not found: {args.log}", file=sys.stderr)
        return 2

    client = None
    if args.speak:
        from dotenv import load_dotenv
        from elevenlabs.client import ElevenLabs

        load_dotenv(Path(__file__).with_name(".env"))
        api_key = os.environ.get("ELEVENLABS_API_KEY")
        if not api_key:
            print("ELEVENLABS_API_KEY is not set. Add it to project/.env or the environment.",
                  file=sys.stderr)
            return 2
        if not args.voice_id:
            print("Set ELEVENLABS_VOICE_ID or pass --voice-id.", file=sys.stderr)
            return 2
        client = ElevenLabs(api_key=api_key)

    counter = {"n": 0}

    def speak(narration: Narration) -> None:
        counter["n"] += 1
        label = f"{counter['n']:03d}-{narration.kind}"
        if client is None:
            print(f"[dry run] {label}: {narration.text}")
            return
        out_path = args.out / f"{label}.mp3"
        synthesize(client, args.voice_id, args.model_id, narration.text, out_path)
        print(f"[spoke] {label}: {narration.text} -> {out_path}")

    narrator = Narrator(speak, min_gap=args.min_gap, max_clips=args.max_clips)

    def handle_line(line: str) -> None:
        narration = narrate_line(line)
        if narration is not None:
            narrator.handle(narration)

    follow(args.log, handle_line, once=args.once, from_start=args.from_start or args.once)
    return 0


if __name__ == "__main__":
    sys.exit(main())

---
title: Give your Minecraft server a voice with ElevenLabs and a log bridge
slug: minecraft-server-log-narrator-elevenlabs
description: Read a Minecraft server log, pick a few events, and speak them with the ElevenLabs text to speech API. No mod needed.
---

# Give your Minecraft server a voice with ElevenLabs and a log bridge

This tutorial builds a small narrator. It reads a Minecraft Java server log as the server writes it. When a player joins, leaves, unlocks an advancement, or dies, the bridge turns that event into one fixed sentence and sends the sentence to ElevenLabs. The result is an MP3 file you can play.

The bridge does not change the game. You do not write a mod, and you do not install anything into the server. The bridge only reads a text file.

## What you need

- Python 3.14 or a recent 3.x version. The project was run on Python 3.14.6.
- An ElevenLabs account and an API key. See [Pricing and the free tier](#pricing-and-the-free-tier).
- A voice ID from your ElevenLabs account.
- A Minecraft Java server that writes a log file. You do not need the game client.

## Why a log bridge and not a mod

A mod runs inside the game. It needs a loader, a build tool, and a matching game version, and each Minecraft update can break it. A log bridge needs none of that. It reads lines the server already writes, and it stays outside the game. If you later want richer events, you can switch the input to a socket. The rest of the code stays the same.

## How it works

1. The bridge opens the log file and reads only new lines as they are added.
2. Each line is checked against a short list of rules. Only the rules in the list can produce speech.
3. A matching line becomes one sentence built from a fixed template. Player names and advancement titles are copied into the sentence, and nothing else from the log is.
4. A cooldown limits how often the bridge speaks, and a cap limits the total number of clips.
5. With `--speak`, the bridge calls the ElevenLabs text to speech endpoint and writes one MP3 per clip. Without it, the bridge prints the sentences only.

Player chat is never read. A line like `<Alex> hello` does not match any rule, so a player cannot type text that the voice says.

## Step 1: Set up the project

Copy the `project/` folder, then create a virtual environment and install the pinned packages:

```bash
cd project
uv venv .venv --python 3.14
uv pip install --python .venv/bin/python -r requirements.txt
```

The pins are `elevenlabs==2.79.0` and `python-dotenv==1.2.4`. The SDK is ElevenLabs' official Python package. The pins are two weeks or more old. I chose them on purpose, so a release that was published yesterday does not reach your machine by accident.

## Step 2: Keep the key out of the code

Copy the example file and fill in your values:

```bash
cp .env.example .env
```

```text
ELEVENLABS_API_KEY=your-key-here
ELEVENLABS_VOICE_ID=your-voice-id-here
```

`.env` is in `.gitignore`, so it is not committed. Keep keys in environment variables or in this local file. Never put a key in front-end code, a web page, or a file you publish.

## Step 3: Read the rules

The rules are a list of regular expressions with a sentence template for each one:

```python
PLAYER = r"(?P<player>\w{3,16})"

RULES = [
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
```

Add a rule by adding one line to this list. A rule that is not in the list cannot speak. The sentence is capped at 120 characters.

## Step 4: Turn a line into speech text

```python
def narrate_message(msg: str):
    for kind, pattern, template in RULES:
        match = pattern.match(msg)
        if match:
            text = template.format(**match.groupdict())[:MAX_CHARS]
            return Narration(kind, text if text.endswith(("!", ".")) else text + ".")
    return None
```

The log line has a timestamp and a thread name in front of the message. The bridge strips them with one more regular expression, `LOG_LINE`, before it calls `narrate_message`.

## Step 5: Limit the cost

Every clip costs characters from your ElevenLabs quota, so the bridge has two limits:

```python
class Narrator:
    def __init__(self, speak, min_gap, max_clips, clock=time.monotonic):
        ...

    def handle(self, narration) -> bool:
        if self.spoken >= self._max_clips:
            return False
        now = self._clock()
        if self._last is not None and now - self._last < self._min_gap:
            return False
        self._last = now
        self.spoken += 1
        self._speak(narration)
        return True
```

The default is one clip every 5 seconds and at most 20 clips per run. Events that fall inside the gap are dropped, not queued. A busy server does not build up a backlog.

## Step 6: Call ElevenLabs

The bridge uses the official SDK. The call below follows the current text to speech reference:

```python
from elevenlabs.client import ElevenLabs

client = ElevenLabs(api_key=api_key)

def synthesize(client, voice_id, model_id, text, out_path):
    audio = client.text_to_speech.convert(
        voice_id=voice_id,
        text=text,
        model_id=model_id,
        output_format="mp3_44100_128",
    )
    out_path.parent.mkdir(parents=True, exist_ok=True)
    with out_path.open("wb") as handle:
        for chunk in audio:
            handle.write(chunk)
```

The endpoint is `POST /v1/text-to-speech/{voice_id}`, and the key goes in the `xi-api-key` header. The SDK sets both for you. The default model in the docs is `eleven_multilingual_v2`, and the project uses it.

## Step 7: Run it

Start with a dry run. It prints what would be spoken and calls nothing:

```bash
.venv/bin/python narrator.py sample-latest.log --once --min-gap 0
```

The output for the sample log:

```text
[dry run] 001-join: Alex has entered the world.
[dry run] 002-advancement: Alex unlocked Stone Age.
[dry run] 003-join: Sam has entered the world.
[dry run] 004-death: Sam did not survive that one.
[dry run] 005-advancement: Alex unlocked Diamonds!
[dry run] 006-leave: Alex has left the world.
```

To follow a live server log, leave out `--once`:

```bash
.venv/bin/python narrator.py /path/to/server/logs/latest.log
```

The bridge keeps running and reads new lines as the server writes them. It starts at the end of the file, so old events do not play.

To make speech, add `--speak`. The bridge writes MP3 files to `out/`:

```bash
.venv/bin/python narrator.py sample-latest.log --once --min-gap 0 --speak --out out
```

If the key or voice ID is missing, the bridge stops with a message and makes no call.

## Pricing and the free tier

I read the ElevenLabs pricing page on 2026-12-03. The numbers below are as the page showed them that day. Check the page before you pay.

- **Free:** $0 a month with 10,000 credits. The page says one credit is about one character of text to speech on the website. The page lists commercial use as a Starter feature, so the free plan does not include a commercial license.
- **Starter:** $6 a month billed monthly, or $60 a year billed yearly. The page also showed a $1 first-month offer with a banner that said it ends December 15. Starter includes 30,000 credits and a commercial license.
- **API access:** The pricing page did not state clearly which plans include API access. Read the plan details before you rely on the API. Also check the credit rate for API calls, which I did not confirm.

A short test uses a few sentences of characters. A busy server can use much more, which is why the cap in Step 5 exists.

## What I ran and what I did not run

I ran the parts that do not need a key or a Minecraft server:

- The unit tests, 10 in all: the event rules, the cooldown and cap, reading only complete lines, log rotation, and the sample log's expected output.
- A test that calls the SDK's `convert` method against a local stub server. It checks the path, the `xi-api-key` header, and the request body. It is a stub, not ElevenLabs. It does not prove ElevenLabs accepts the request.
- Dry runs on the sample log, a live-follow check that appends lines to a growing file, and two error paths.

I did not run these steps:

- **Speech generation with ElevenLabs:** NOT RUN. `ELEVENLABS_API_KEY` is not set on the machine I built this on, and no voice ID was available. The code path is covered only by the stub test.
- **In-game playback:** NOT RUN. The machine has no Java runtime and no Minecraft server or client. I did not check a real server log. The sample lines are lines I wrote in the vanilla log format. The log path `logs/latest.log` is the common default. I did not confirm it in official docs, so the bridge takes the path as an argument.

## Where to take it next

- Read events from a socket. The rule and speech code does not change. Only the reader does.
- Add a voice for each player, using a voice ID per name in the environment.
- Add a playback step, for example `afplay` on macOS. I left playback out so the example makes files only.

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

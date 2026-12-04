"""The asset log: one entry per file the game ships, with the model, licence, source and date.

Generators call log_asset(). Run this file to print the log as a table and check that every
file in game/public/assets has an entry and that no entry points at a missing or changed file.
"""
import hashlib
import json
import sys
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LOG_DIR = ROOT / "asset-log"
MODELS = LOG_DIR / "models.json"
ENTRIES = LOG_DIR / "assets.json"
TABLE = LOG_DIR / "ASSET_LOG.md"
SHIPPED = ROOT / "game" / "public" / "assets"
NOT_ASSETS = {"lines.json"}

# Sound effects are code, not files, so they are logged by name with the file that makes them.
CODE_ASSETS = [
    {"file": "sfx: jump, pickup, land, fall", "kind": "sound effect", "model": "none (Web Audio API code)",
     "revision": "-", "licence": "your own code", "source": "game/src/sfx.js", "prompt": "-"},
]


def sha256(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def load_models():
    if not MODELS.exists():
        raise SystemExit("asset-log/models.json is missing: run scripts/check_models.py first")
    return json.loads(MODELS.read_text())


def log_asset(path, kind, model_key, revision, prompt, settings, seconds):
    """Add or replace the entry for one file, so running a generator twice keeps one entry."""
    model = load_models()[model_key]
    rel = Path(path).resolve().relative_to(SHIPPED).as_posix()
    entries = [e for e in json.loads(ENTRIES.read_text()) if e["file"] != rel] if ENTRIES.exists() else []
    entries.append({
        "file": rel, "kind": kind, "model": model["name"], "repo": model["repo"], "revision": revision,
        "licence": model["licence"], "source": model["page"], "prompt": prompt, "settings": settings,
        "made": date.today().isoformat(), "seconds": round(seconds, 1), "sha256": sha256(path)[:16],
    })
    entries.sort(key=lambda e: e["file"])
    ENTRIES.write_text(json.dumps(entries, indent=2) + "\n")


def check():
    entries = json.loads(ENTRIES.read_text()) if ENTRIES.exists() else []
    logged = {e["file"]: e for e in entries}
    shipped = sorted(p.relative_to(SHIPPED).as_posix() for p in SHIPPED.rglob("*")
                     if p.is_file() and p.name not in NOT_ASSETS)
    problems = [f"not in the log: {f}" for f in shipped if f not in logged]
    for f, e in logged.items():
        p = SHIPPED / f
        if not p.exists():
            problems.append(f"logged but missing: {f}")
        elif sha256(p)[:16] != e["sha256"]:
            problems.append(f"changed since it was logged: {f}")

    rows = ["| File | Kind | Model | Revision | Licence | Source | Made | Prompt or text |",
            "|---|---|---|---|---|---|---|---|"]
    for e in entries + CODE_ASSETS:
        rows.append(f"| {e['file']} | {e['kind']} | {e['model']} | {e['revision'][:10]} | {e['licence']} | "
                    f"{e['source']} | {e.get('made', '-')} | {e['prompt']} |")
    TABLE.write_text("# Asset log\n\n" + "\n".join(rows) + "\n")
    for e in entries + CODE_ASSETS:
        print(f"{e['file']:<30} {e['kind']:<13} {e['model']:<30} {e['revision'][:10]:<10} {e['licence']:<13} {e.get('made', '-')}")
    print(f"\nshipped files: {len(shipped)}, logged files: {len(logged)}, problems: {len(problems)}")
    for p in problems:
        print("PROBLEM", p)
    print(f"wrote {TABLE.relative_to(ROOT)}")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(check())

"""Read each model's licence and current revision from its Hugging Face page and save them.

The licence comes from the model card's metadata. The lines of the card that mention
commercial use are printed so you can read them yourself before you ship.
"""
import json
import re
import urllib.request
from datetime import date

from asset_log import LOG_DIR, MODELS

CHECK = {
    "flux2-klein-4b": {"name": "FLUX.2 [klein] 4B (4-bit MLX)", "repo": "mlx-community/flux2-klein-4b-4bit",
                       "base": "black-forest-labs/FLUX.2-klein-4B"},
    "kokoro": {"name": "Kokoro-82M v1.0", "repo": "hexgrad/Kokoro-82M"},
    "ace-step": {"name": "ACE-Step 1.5 turbo", "repo": "ACE-Music/Ace-Step1.5",
                 "parts": ["acestep-v15-turbo/", "vae/", "Qwen3-Embedding-0.6B/"]},
}
# Read for the size and licence only: the other image model on the event list.
CONSIDERED = ["Tongyi-MAI/Z-Image-Turbo"]


def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": "lantern-run-asset-log"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read().decode("utf-8", "replace")


def short(text, limit=170):
    return text if len(text) <= limit else text[:limit].rsplit(" ", 1)[0] + " ..."


def gb(files, parts=None):
    """Total size in GB, or the size of the listed folders out of the total."""
    total = sum(files.values()) / 1e9
    if not parts:
        return f"{total:.1f} GB"
    used = sum(size for name, size in files.items() if name.startswith(tuple(parts))) / 1e9
    return f"{used:.1f} GB of {total:.1f} GB ({', '.join(p.rstrip('/') for p in parts)})"


def card(repo):
    meta = json.loads(get(f"https://huggingface.co/api/models/{repo}?blobs=true"))
    readme = get(f"https://huggingface.co/{repo}/raw/main/README.md")
    commercial = [short(re.sub(r"[^\x20-\x7E]|\*\*", "", line).strip(" >*-"))
                  for line in readme.splitlines() if "commercial" in line.lower()]
    return {"licence": meta.get("cardData", {}).get("license", "not stated"),
            "revision": meta["sha"], "updated": meta["lastModified"][:10],
            "files": {f["rfilename"]: f.get("size") or 0 for f in meta["siblings"]},
            "page": f"https://huggingface.co/{repo}", "commercial_lines": commercial}


models = {}
for key, m in CHECK.items():
    info = {**m, **card(m["repo"]), "checked": date.today().isoformat()}
    if "base" in m:
        info["base_model"] = card(m["base"])
    models[key] = info
    print(f"{m['name']}\n  page:     {info['page']}\n  licence:  {info['licence']}"
          f"\n  revision: {info['revision'][:10]} (updated {info['updated']})\n  download: {gb(info['files'], m.get('parts'))}")
    for line in info["commercial_lines"][:3]:
        print(f"  card says: {line}")
    if "base" in m:
        b = info["base_model"]
        print(f"  based on: {b['page']}\n  base licence: {b['licence']}, full-size download {gb(b['files'])}")
        for line in b["commercial_lines"][:3]:
            print(f"  base card says: {line}")
    print()

for repo in CONSIDERED:
    c = card(repo)
    print(f"Not used: {repo}, licence {c['licence']}, full-size download {gb(c['files'])}\n")

for info in models.values():
    info.pop("files")
    info.get("base_model", {}).pop("files", None)
LOG_DIR.mkdir(exist_ok=True)
MODELS.write_text(json.dumps(models, indent=2) + "\n")
print(f"saved {len(models)} models to asset-log/models.json")

"""Refresh the gen5 sprite set used by the app (public/sprites/gen5).

    python scripts/fetch-sprites.py

Only needed if the bundled icons go missing or new formes show up on Showdown.
The build embeds whatever is in public/sprites/gen5 as base64, so re-run
`npm run build:single` afterwards.
"""
from __future__ import annotations

import concurrent.futures as cf
import os
import re
import urllib.request

BASE = "https://play.pokemonshowdown.com/sprites/gen5/"
HEADERS = {"User-Agent": "Mozilla/5.0", "Referer": "https://play.pokemonshowdown.com/"}
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT, "public", "sprites", "gen5")


def fetch(url: str, timeout: int = 30) -> bytes:
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.read()


def download(name: str) -> int:
    """1 = downloaded, 0 = already present, -1 = failed."""
    path = os.path.join(OUT_DIR, name)
    if os.path.exists(path) and os.path.getsize(path) > 200:
        return 0
    try:
        with open(path, "wb") as fh:
            fh.write(fetch(BASE + name))
        return 1
    except Exception:
        return -1


def main() -> None:
    html = fetch(BASE).decode("utf-8", "ignore")
    names = [n[2:] for n in re.findall(r'href="(\./[^"]+\.png)"', html)]
    print("found", len(names), flush=True)
    os.makedirs(OUT_DIR, exist_ok=True)
    with cf.ThreadPoolExecutor(16) as pool:
        result = list(pool.map(download, names))
    print(
        "downloaded", result.count(1),
        "skipped", result.count(0),
        "failed", result.count(-1),
        flush=True,
    )


if __name__ == "__main__":
    main()

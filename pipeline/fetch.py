"""Download the raw inputs into pipeline/cache (never committed).

Usage: python pipeline/fetch.py [--force]
"""

from __future__ import annotations

import argparse
import gzip
import shutil
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
CACHE = HERE / "cache"
# Generic on purpose: no personal contact details in requests.
USER_AGENT = "trainle-pipeline/1.0"
QLEVER = "https://qlever.dev/api/osm-planet"
NATURAL_EARTH = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/"
FACTBOOK = "https://codeload.github.com/factbook/factbook.json/zip/refs/heads/master"

NE_FILES = [
    "ne_10m_admin_0_countries_deu",
    "ne_10m_populated_places",
    "ne_10m_coastline",
    "ne_10m_lakes",
    "ne_10m_rivers_lake_centerlines",
]


def download(url: str, dest: Path, data: bytes | None = None, headers: dict | None = None) -> None:
    for attempt in range(5):
        try:
            request = urllib.request.Request(
                url, data=data, headers={"User-Agent": USER_AGENT, **(headers or {})}
            )
            with urllib.request.urlopen(request, timeout=1800) as response:
                partial = dest.with_suffix(dest.suffix + ".part")
                with open(partial, "wb") as out:
                    shutil.copyfileobj(response, out)
                partial.replace(dest)
            return
        except OSError as error:
            # A refusal will not change on retry; show the reason given.
            refused = isinstance(error, urllib.error.HTTPError) and error.code == 403
            if refused:
                print(error.read(600).decode("utf-8", "replace"))
            if refused or attempt == 4:
                raise
            wait = 30 * 2**attempt
            print(f"  {error}; retrying in {wait}s")
            time.sleep(wait)


def fetch_rail(dest: Path) -> None:
    query = (HERE / "rail.rq").read_text(encoding="utf-8")
    download(
        QLEVER,
        dest,
        data=urllib.parse.urlencode({"query": query}).encode(),
        headers={"Accept": "text/tab-separated-values", "Accept-Encoding": "gzip"},
    )
    # A truncated or error response must not pass silently.
    rows = 0
    with gzip.open(dest, "rt", encoding="utf-8") as lines:
        header = next(lines)
        if not header.startswith("?hs"):
            raise SystemExit(f"Unexpected response from QLever: {header[:200]}")
        for _ in lines:
            rows += 1
    if rows < 1_000_000:
        raise SystemExit(f"Only {rows} railway ways returned; expected over a million")
    print(f"  {rows} railway ways")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--force", action="store_true", help="download again even if cached")
    args = parser.parse_args()
    CACHE.mkdir(exist_ok=True)

    jobs = [("rail.tsv.gz", None), ("factbook.zip", FACTBOOK)]
    jobs += [(f"{name}.geojson", NATURAL_EARTH + f"{name}.geojson") for name in NE_FILES]
    for name, url in jobs:
        dest = CACHE / name
        if dest.exists() and not args.force:
            print(f"{name}: cached")
            continue
        print(f"{name}: downloading")
        if url is None:
            fetch_rail(dest)
        else:
            download(url, dest)


if __name__ == "__main__":
    main()

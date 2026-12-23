"""Read the planet-wide railway dump, split it by country and tidy it."""

from __future__ import annotations

import gzip
import pickle
import re

import numpy as np
import shapely
from shapely.geometry import LineString, MultiLineString, box
from shapely.strtree import STRtree

from geodata import CACHE, Country

EXCLUDED_USAGE = {"industrial", "military", "tourism", "leisure", "test"}
HIGH_SPEED_KMH = 200
SPLIT_CACHE = CACHE / "rail_by_country.pickle"


def _value(field: str) -> str:
    return field.strip('"')


def is_high_speed(highspeed: str, maxspeed: str) -> bool:
    if highspeed == "yes":
        return True
    match = re.match(r"^\s*(\d+(?:\.\d+)?)\s*(mph)?", maxspeed)
    if not match:
        return False
    speed = float(match.group(1)) * (1.609344 if match.group(2) else 1)
    return speed >= HIGH_SPEED_KMH


def read_ways():
    """Yield (coordinates as an (n, 2) lon/lat array, is_high_speed)."""
    with gzip.open(CACHE / "rail.tsv.gz", "rt", encoding="utf-8") as lines:
        next(lines)
        for line in lines:
            hs, maxspeed, usage, disused, abandoned, preserved, wkt = line.rstrip("\n").split("\t")
            if _value(usage) in EXCLUDED_USAGE:
                continue
            if "yes" in (_value(disused), _value(abandoned), _value(preserved)):
                continue
            start = wkt.find("LINESTRING(")
            if start < 0:
                continue
            body = wkt[start + 11 : wkt.index(")", start)]
            coords = np.array(body.replace(",", " ").split(), dtype=float).reshape(-1, 2)
            if len(coords) >= 2:
                yield coords, is_high_speed(_value(hs), _value(maxspeed))


class CountryLocator:
    """Fast point-in-country lookup, with a small tolerance for coastal lines."""

    def __init__(self, countries: dict[str, Country], cell: float = 2.0):
        pieces, owners = [], []
        for iso3, country in countries.items():
            for part in getattr(country.geometry, "geoms", [country.geometry]):
                minx, miny, maxx, maxy = part.bounds
                for x in np.arange(np.floor(minx / cell) * cell, maxx, cell):
                    for y in np.arange(np.floor(miny / cell) * cell, maxy, cell):
                        piece = part.intersection(box(x, y, x + cell, y + cell))
                        if not piece.is_empty:
                            pieces.append(piece)
                            owners.append(iso3)
        shapely.prepare(pieces)
        self.tree = STRtree(pieces)
        self.owners = np.array(owners)

    def locate(self, points: np.ndarray) -> np.ndarray:
        geometries = shapely.points(points)
        result = np.full(len(points), "", dtype="U3")
        point_index, piece_index = self.tree.query(geometries, predicate="intersects")
        result[point_index] = self.owners[piece_index]
        missing = np.flatnonzero(result == "")
        if len(missing):
            (near_point, near_piece) = self.tree.query_nearest(
                geometries[missing], max_distance=0.05, all_matches=False
            )
            result[missing[near_point]] = self.owners[near_piece]
        return result


def split_by_country(countries: dict[str, Country], refresh: bool = False):
    """Return {iso3: [(coords, high_speed), ...]}, cached between runs."""
    source = CACHE / "rail.tsv.gz"
    # The dump is only needed to refresh the split, so it may be missing.
    fresh = SPLIT_CACHE.exists() and (
        not source.exists() or SPLIT_CACHE.stat().st_mtime > source.stat().st_mtime
    )
    if not refresh and fresh:
        if not source.exists():
            print("  rail.tsv.gz is missing: using the railways split earlier")
        with open(SPLIT_CACHE, "rb") as handle:
            return pickle.load(handle)

    locator = CountryLocator(countries)
    result: dict[str, list] = {}
    batch: list = []

    def flush() -> None:
        # Test both ends and the middle; only ways that straddle a border are
        # examined segment by segment.
        samples = np.array([[w[0][0], w[0][len(w[0]) // 2], w[0][-1]] for w in batch])
        found = locator.locate(samples.reshape(-1, 2)).reshape(-1, 3)
        for (coords, high_speed), (a, b, c) in zip(batch, found):
            if a == b == c:
                if a:
                    result.setdefault(str(a), []).append((coords.astype(np.float32), high_speed))
                continue
            owners = locator.locate((coords[1:] + coords[:-1]) / 2)
            first = 0
            for i in range(1, len(owners) + 1):
                if i == len(owners) or owners[i] != owners[first]:
                    if owners[first]:
                        piece = coords[first : i + 1].astype(np.float32)
                        result.setdefault(str(owners[first]), []).append((piece, high_speed))
                    first = i
        batch.clear()

    total = 0
    for way in read_ways():
        batch.append(way)
        if len(batch) >= 50_000:
            total += len(batch)
            flush()
            print(f"  {total} ways assigned", flush=True)
    if batch:
        flush()
    with open(SPLIT_CACHE, "wb") as handle:
        pickle.dump(result, handle, protocol=pickle.HIGHEST_PROTOCOL)
    return result


def join_ways(ways):
    """Chain ways that share end points.

    OpenStreetMap splits lines at every bridge and crossing. Collapsing tracks
    way by way would leave a small break at many of those joints.
    """
    joined = []
    for high_speed in (False, True):
        lines = [LineString(c) for c, h in ways if h == high_speed]
        if not lines:
            continue
        merged = shapely.line_merge(MultiLineString(lines))
        parts = getattr(merged, "geoms", [merged])
        joined.extend((np.asarray(part.coords), high_speed) for part in parts)
    return joined


def collapse_tracks(ways, spacing: float = 30.0, cell: float = 40.0, bridge: float = 250.0):
    """Reduce parallel tracks to one line each, so lengths are route lengths.

    ways: [(coords in metres, high_speed)]. High-speed and long ways claim space
    first; later ways keep only the stretches that are not already covered.
    Returns (lines, high_speed_lines, km, high_speed_km).
    """
    ways = join_ways(ways)
    lengths = [float(np.hypot(*np.diff(c, axis=0).T).sum()) for c, _ in ways]
    order = sorted(range(len(ways)), key=lambda i: (not ways[i][1], -lengths[i]))
    covered: set[int] = set()
    offsets = [dx * 10_000_000 + dy for dx in (-1, 0, 1) for dy in (-1, 0, 1)]
    out: tuple[list, list] = ([], [])
    metres = [0.0, 0.0]

    for i in order:
        coords, high_speed = ways[i]
        steps = np.hypot(*np.diff(coords, axis=0).T)
        along = np.concatenate([[0.0], np.cumsum(steps)])
        total = along[-1]
        if total <= 0:
            continue
        count = max(2, int(np.ceil(total / spacing)) + 1)
        targets = np.linspace(0, total, count)
        dense = np.column_stack(
            [np.interp(targets, along, coords[:, 0]), np.interp(targets, along, coords[:, 1])]
        )
        cells = np.floor(dense / cell).astype(np.int64)
        keys = (cells[:, 0] * 10_000_000 + cells[:, 1]).tolist()
        free = [key not in covered for key in keys]
        step = total / (count - 1)

        # A line that is new elsewhere keeps short overlaps (junctions,
        # crossings), so that it stays in one piece.
        if any(free):
            low = None
            for j in range(count + 1):
                if j < count and not free[j]:
                    low = j if low is None else low
                elif low is not None:
                    if (j - low) * step <= bridge:
                        free[low:j] = [True] * (j - low)
                    low = None

        start = None
        for j in range(count + 1):
            if j < count and free[j]:
                if start is None:
                    start = j
                continue
            if start is None:
                continue
            # One covered sample either side keeps junctions joined up.
            low, high = max(0, start - 1), min(count - 1, j)
            real = (j - start) * step
            if real > 2 * spacing or (start == 0 and j == count):
                inside = (along > targets[low]) & (along < targets[high])
                piece = np.vstack([dense[low], coords[inside], dense[high]])
                out[1 if high_speed else 0].append(piece)
                metres[1 if high_speed else 0] += min(real, total)
            start = None

        for key in set(keys):
            covered.update(key + offset for offset in offsets)

    km = (metres[0] + metres[1]) / 1000
    return out[0], out[1], km, metres[1] / 1000

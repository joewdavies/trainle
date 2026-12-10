"""Build public/data and pipeline/report.md from the cached downloads.

Usage:
  python pipeline/fetch.py
  python pipeline/build.py                       # every eligible country
  python pipeline/build.py --only ESP,JPN,GBR    # a subset, for development
"""

from __future__ import annotations

import argparse
import gzip
import hashlib
import json
import math
import re
import sys
import zipfile
from pathlib import Path

import numpy as np
import shapely
import yaml
from pyproj import Transformer
from shapely.geometry import LineString, MultiLineString, box
from shapely.ops import unary_union
from shapely.strtree import STRtree

import geodata
from railways import collapse_tracks, split_by_country

HERE = Path(__file__).resolve().parent
DATA = HERE.parent / "public" / "data"
SIZE_BUDGET = 100_000  # bytes, gzipped
SNAP_METRES = 150.0
# Tidying must not eat the network: a build fails below this share.
MIN_KEPT = 0.85


# ---------------------------------------------------------------- geometry ---


class Projector:
    """Local Lambert azimuthal equal-area projection, in metres."""

    def __init__(self, lon: float, lat: float):
        crs = f"+proj=laea +lat_0={lat} +lon_0={lon} +datum=WGS84 +units=m"
        self._forward = Transformer.from_crs("EPSG:4326", crs, always_xy=True)
        self._inverse = Transformer.from_crs(crs, "EPSG:4326", always_xy=True)

    def forward(self, coords: np.ndarray) -> np.ndarray:
        x, y = self._forward.transform(coords[:, 0], coords[:, 1])
        return np.column_stack([x, y])

    def inverse(self, coords: np.ndarray) -> np.ndarray:
        x, y = self._inverse.transform(coords[:, 0], coords[:, 1])
        return np.column_stack([x, y])

    def geometry(self, geometry):
        return shapely.transform(geometry, self.forward)


def lines_of(geometry) -> list[LineString]:
    if geometry.is_empty:
        return []
    if geometry.geom_type == "LineString":
        return [geometry]
    if geometry.geom_type in ("Polygon", "MultiPolygon"):
        return lines_of(geometry.boundary)
    return [line for part in getattr(geometry, "geoms", []) for line in lines_of(part)]


def snap_ends(groups: list[list[np.ndarray]]) -> list[list[np.ndarray]]:
    """Give line ends that nearly touch exactly the same coordinates."""
    grid: dict[tuple[int, int], list[np.ndarray]] = {}

    def snap(point: np.ndarray) -> np.ndarray:
        cx, cy = int(point[0] // SNAP_METRES), int(point[1] // SNAP_METRES)
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for other in grid.get((cx + dx, cy + dy), []):
                    if math.hypot(*(other - point)) <= SNAP_METRES:
                        return other
        grid.setdefault((cx, cy), []).append(point)
        return point

    result = []
    for group in groups:
        snapped = []
        for line in group:
            line = line.copy()
            line[0] = snap(line[0].copy())
            line[-1] = snap(line[-1].copy())
            snapped.append(line)
        result.append(snapped)
    return result


def merge_lines(pieces: list[np.ndarray]) -> list[np.ndarray]:
    segments = [LineString(p) for p in pieces if len(p) >= 2 and np.ptp(p, axis=0).any()]
    if not segments:
        return []
    merged = shapely.line_merge(MultiLineString(segments))
    return [np.asarray(line.coords) for line in lines_of(merged)]


def drop_stubs(groups: list[list[np.ndarray]], minimum: float) -> list[list[np.ndarray]]:
    """Remove very short spurs hanging off a junction: noise at map scale."""
    degree: dict[tuple, int] = {}
    for group in groups:
        for line in group:
            for end in (tuple(line[0]), tuple(line[-1])):
                degree[end] = degree.get(end, 0) + 1

    def is_spur(line: np.ndarray) -> bool:
        ends = sorted((degree[tuple(line[0])], degree[tuple(line[-1])]))
        return ends[0] == 1 and ends[1] >= 3

    return [
        [
            line
            for line in group
            if np.hypot(*np.diff(line, axis=0).T).sum() >= minimum or not is_spur(line)
        ]
        for group in groups
    ]


def drop_specks(groups: list[list[np.ndarray]], minimum: float) -> list[list[np.ndarray]]:
    """Remove connected pieces so short that they would show as a dot."""
    parent: dict[tuple, tuple] = {}

    def root(node: tuple) -> tuple:
        while parent.setdefault(node, node) != node:
            parent[node] = parent[parent[node]]
            node = parent[node]
        return node

    lines = [line for group in groups for line in group]
    for line in lines:
        parent[root(tuple(line[0]))] = root(tuple(line[-1]))
    size: dict[tuple, float] = {}
    for line in lines:
        key = root(tuple(line[0]))
        size[key] = size.get(key, 0.0) + float(np.hypot(*np.diff(line, axis=0).T).sum())
    return [[line for line in group if size[root(tuple(line[0]))] >= minimum] for group in groups]


def total_length(groups: list[list[np.ndarray]]) -> float:
    return sum(float(np.hypot(*np.diff(line, axis=0).T).sum()) for group in groups for line in group)


def simplify(lines: list[np.ndarray], tolerance: float) -> list[np.ndarray]:
    out = []
    for line in lines:
        simple = LineString(line).simplify(tolerance, preserve_topology=False)
        coords = np.asarray(simple.coords)
        if len(coords) >= 2:
            out.append(coords)
    return out


def encode(lines: list[np.ndarray], projector: Projector, scale: int) -> list[list[int]]:
    """Quantise to integers: [x0, y0, dx1, dy1, ...] per line."""
    encoded = []
    for line in lines:
        grid = np.round(projector.inverse(line) * scale).astype(np.int64)
        keep = np.concatenate([[True], np.any(np.diff(grid, axis=0) != 0, axis=1)])
        grid = grid[keep]
        if len(grid) < 2:
            continue
        deltas = np.vstack([grid[:1], np.diff(grid, axis=0)])
        encoded.append(deltas.ravel().tolist())
    return encoded


def clip_lines(geometries: list, window, tolerance: float, minimum: float = 0.0) -> list[np.ndarray]:
    out = []
    for geometry in geometries:
        for line in lines_of(geometry.intersection(window)):
            if line.length < minimum:
                continue
            coords = np.asarray(line.simplify(tolerance, preserve_topology=False).coords)
            if len(coords) >= 2:
                out.append(coords)
    return out


# ------------------------------------------------------------------ helpers ---


class Nearby:
    """Pre-filter world features to those that could fall inside a window."""

    def __init__(self, geometries: list):
        self.geometries = geometries
        self.bounds = np.array([g.bounds for g in geometries])

    def indices(self, lon: float, lat: float, radius_km: float) -> list[int]:
        reach = radius_km / 111.0
        low, high = max(-90.0, lat - reach), min(90.0, lat + reach)
        widest = max(math.cos(math.radians(min(89.0, max(abs(low), abs(high))))), 0.02)
        spread = min(180.0, reach / widest)
        b = self.bounds
        in_lat = (b[:, 1] <= high) & (b[:, 3] >= low)
        in_lon = np.zeros(len(b), dtype=bool)
        for shift in (-360, 0, 360):
            in_lon |= (b[:, 0] + shift <= lon + spread) & (b[:, 2] + shift >= lon - spread)
        return np.flatnonzero(in_lat & in_lon).tolist()


def factbook_lengths() -> dict[str, float]:
    result = {}
    with zipfile.ZipFile(geodata.CACHE / "factbook.zip") as archive:
        for name in archive.namelist():
            if not name.endswith(".json"):
                continue
            try:
                total = json.loads(archive.read(name))["Transportation"]["Railways"]["total"]["text"]
            except (KeyError, TypeError, ValueError):
                continue
            match = re.search(r"([\d,]+(?:\.\d+)?)\s*km", total)
            if match:
                result[Path(name).stem.upper()] = float(match.group(1).replace(",", ""))
    return result


def country_aliases(country: geodata.Country, config: dict) -> list[str]:
    seen = {name.casefold() for name in display_names(country, config).values()}
    aliases = []
    for alias in [*config.get("aliases", {}).get(country.iso3, []), *country.alt_names, country.iso3]:
        if alias.casefold() not in seen:
            seen.add(alias.casefold())
            aliases.append(alias)
    return aliases


def display_names(country: geodata.Country, config: dict) -> dict:
    override = config.get("names", {}).get(country.iso3, {})
    return {
        "en": override.get("en", country.name_en),
        "es": override.get("es", country.name_es),
    }


def main_part(geometry):
    parts = list(getattr(geometry, "geoms", [geometry]))
    # Square-degree area corrected for latitude is enough to find the largest.
    return max(parts, key=lambda p: p.area * math.cos(math.radians(p.centroid.y)))


def centroid_of(country: geodata.Country) -> tuple[float, float]:
    part = main_part(country.geometry)
    guess = part.representative_point()
    projector = Projector(guess.x, guess.y)
    centre = projector.geometry(part).centroid
    lon, lat = projector.inverse(np.array([[centre.x, centre.y]]))[0]
    return float(lon), float(lat)


# ------------------------------------------------------------------ country ---


class World:
    def __init__(self, config: dict):
        self.config = config
        self.countries = geodata.load_countries()
        self.places = geodata.load_places()
        self.coast = Nearby(geodata.load_coastline())
        self.lakes = Nearby(geodata.load_lakes())
        self.rivers = Nearby(geodata.load_rivers())
        self.small_lakes = Nearby(geodata.load_lakes(99))
        self.small_rivers = Nearby(geodata.load_rivers(99))
        parts, owners = [], []
        for iso3, country in self.countries.items():
            for part in getattr(country.geometry, "geoms", [country.geometry]):
                parts.append(part)
                owners.append(iso3)
        self.outlines = Nearby(parts)
        self.outline_owner = owners
        self.part_tree = STRtree(parts)

    def abroad(self, iso3: str, point) -> bool:
        """Whether a point is inside, or nearest to, another country."""
        found = self.part_tree.query(point, predicate="intersects")
        if not len(found):
            found = self.part_tree.query_nearest(point)
        return iso3 not in {self.outline_owner[i] for i in found}


def frame_parts(parts: list, ways: list, config: dict):
    """Choose the polygons to draw: the mainland plus territory that has rail.

    Returns (kept part indices, ways inside them).
    """
    tree = STRtree(parts)
    middles = shapely.points([w[0][len(w[0]) // 2] for w in ways])
    found, nearest = tree.query_nearest(middles, all_matches=False)
    part_of = np.empty(len(ways), dtype=int)
    part_of[found] = nearest
    length = np.array([np.hypot(*np.diff(w[0], axis=0).T).sum() for w in ways])
    per_part = np.bincount(part_of, weights=length, minlength=len(parts))
    total = per_part.sum()

    kept = {int(per_part.argmax())}
    candidates = [i for i in np.flatnonzero(per_part > 0).tolist() if i not in kept]
    grew = True
    while grew:
        grew = False
        for i in list(candidates):
            close = any(parts[i].distance(parts[k]) <= config["frame_max_gap_km"] * 1000 for k in kept)
            if close or per_part[i] >= config["frame_min_share"] * total:
                kept.add(i)
                candidates.remove(i)
                grew = True
    return kept, [w for w, p in zip(ways, part_of) if p in kept]


def pick_cities(world: World, iso3: str, projector: Projector, frame) -> list[dict]:
    inside = []
    wrong = world.config.get("drop_cities", {}).get(iso3, [])
    for place in world.places:
        if place.iso3 != iso3 or place.name in wrong:
            continue
        x, y = projector.forward(np.array([[place.lon, place.lat]]))[0]
        if frame.distance(shapely.Point(x, y)) >= 30_000:
            continue
        # A few places are coded to the wrong side of a border.
        if world.abroad(iso3, shapely.Point(place.lon, place.lat)):
            print(f"    skipped {place.name}: lies outside {iso3}")
            continue
        inside.append(place)
    inside.sort(key=lambda p: -p.population)
    wanted = world.config.get("capitals", {}).get(iso3)
    capital = next((p for p in inside if p.name == wanted), None) if wanted else None
    capital = capital or next((p for p in inside if p.capital), None)
    others = [p for p in inside if p is not capital][: world.config["cities_per_country"]]
    chosen = ([capital] if capital else []) + others
    renamed = world.config.get("city_names", {})
    result = []
    for p in chosen:
        names = renamed.get(p.name) or {
            "en": p.name_en,
            "es": p.name_es,
            "fr": p.name_fr,
            "de": p.name_de,
        }
        city = {"name": names["en"], "lon": round(p.lon, 3), "lat": round(p.lat, 3)}
        for language in ("es", "fr", "de"):
            name = names.get(language, names["en"])
            if name != names["en"]:
                city[language] = name
        city["capital"] = p is capital
        result.append(city)
    return result


def build_country(world: World, iso3: str, raw: list, facts: dict) -> dict | None:
    config = world.config
    country = world.countries[iso3]
    lon0, lat0 = centroid_of(country)
    projector = Projector(lon0, lat0)

    sizes = [len(c) for c, _ in raw]
    projected = projector.forward(np.vstack([c for c, _ in raw]).astype(float))
    ways = list(zip(np.split(projected, np.cumsum(sizes)[:-1]), [h for _, h in raw]))

    normal, fast, km, fast_km = collapse_tracks(ways)
    forced = iso3 in config.get("include", [])
    if km < config["min_km"] and not forced:
        return None

    parts = [projector.geometry(p) for p in getattr(country.geometry, "geoms", [country.geometry])]
    tagged = [(line, False) for line in normal] + [(line, True) for line in fast]
    kept, tagged = frame_parts(parts, tagged, config)
    # Islands without rail still belong on the map when they are close by.
    near = config["frame_island_gap_km"] * 1000
    shown = [parts[i] for i in range(len(parts)) if i in kept or any(parts[i].distance(parts[k]) <= near for k in kept)]
    frame = unary_union([p.buffer(200) for p in shown]).buffer(-200)

    groups = snap_ends([[l for l, h in tagged if not h], [l for l, h in tagged if h]])
    groups = [merge_lines(group) for group in groups]

    everything = np.vstack([line for group in groups for line in group])
    low, high = everything.min(axis=0), everything.max(axis=0)
    width, height = high - low
    extent = max(width, height)
    margin = extent * 0.6
    # The view zooms out to show the whole border, so context reaches past it.
    outline = np.array(frame.bounds)
    reach_low = np.minimum(low, outline[:2])
    reach_high = np.maximum(high, outline[2:])
    window = box(*(reach_low - margin), *(reach_high + margin))
    # Water is kept to the country: rivers and lakes stop at its border.
    inside = frame.buffer(extent / 450).intersection(window)

    centre_xy = (low + high) / 2
    centre_lon, centre_lat = projector.inverse(centre_xy[None, :])[0]
    corners_xy = np.array(window.exterior.coords)
    radius_km = float(np.hypot(*(corners_xy - centre_xy).T).max()) / 1000

    # Context layers.
    def world_features(source: Nearby) -> list:
        return [
            projector.geometry(source.geometries[i])
            for i in source.indices(centre_lon, centre_lat, radius_km)
        ]

    # The water clue is lakes and rivers only: a coastline traces most of a
    # coastal country's outline and would give it away on the second clue.
    lakes = world_features(world.lakes)
    rivers = world_features(world.rivers)
    # A country with next to no water gets the smaller features.
    # Only water inside the country and in view at the start counts.
    seen = box(*low, *high).intersection(inside)
    shown_water = sum(g.intersection(seen).length for g in [*rivers, *(l.boundary for l in lakes)])
    if shown_water < extent * 0.3:
        lakes = world_features(world.small_lakes)
        rivers = world_features(world.small_rivers)
    # Where there is still next to none (islands, deserts), the coast is all
    # the water there is, so the clue would otherwise add nothing.
    shown_water = sum(g.intersection(seen).length for g in [*rivers, *(l.boundary for l in lakes)])
    coast = world_features(world.coast) if shown_water < extent * 0.1 else []
    outlines = [
        projector.geometry(world.outlines.geometries[i])
        for i in world.outlines.indices(centre_lon, centre_lat, radius_km)
        if world.outline_owner[i] != iso3
    ]

    projection = {"type": "azimuthal", "rotate": [round(-float(centre_lon), 3), round(-float(centre_lat), 3)]}
    if width > 1.8 * height and width > 1_500_000:
        corners = projector.inverse(np.array([[centre_xy[0], low[1]], [centre_xy[0], high[1]]]))
        south, north = corners[:, 1]
        projection = {
            "type": "conic",
            "rotate": [round(-float(centre_lon), 3), 0],
            "parallels": [
                round(float(south + (north - south) / 6), 2),
                round(float(north - (north - south) / 6), 2),
            ],
        }

    context_tolerance = extent / 900
    fact = facts.get(iso3)
    cities = pick_cities(world, iso3, projector, frame)
    hint_lon, hint_lat = lon0, lat0

    # Coarsen until the file fits the size budget.
    detail = 1.0
    for _ in range(8):
        tolerance = extent / config["rail_detail"] * detail
        scale = int(round(3 * 111_000 / tolerance))
        trimmed = drop_specks(drop_stubs(groups, tolerance * 2), tolerance * 6)
        kept_share = total_length(trimmed) / total_length(groups)
        rail, highspeed = (simplify(group, tolerance) for group in trimmed)
        coarse = context_tolerance * detail
        border = clip_lines([frame.boundary], window, coarse, coarse * 4)
        water = clip_lines(coast, inside, coarse, coarse * 3)
        water += clip_lines([l.boundary for l in lakes], inside, coarse, coarse * 3)
        water += clip_lines(rivers, inside, coarse, coarse * 3)
        own = frame.boundary.simplify(coarse).buffer(coarse * 3)
        neighbours = []
        for outline in outlines:
            for line in lines_of(outline.boundary.intersection(window).difference(own)):
                if line.length > coarse * 12:
                    coords = np.asarray(line.simplify(coarse * 1.6, preserve_topology=False).coords)
                    neighbours.append(coords)

        document = {
            "iso3": iso3,
            "name": display_names(country, config),
            "aliases": country_aliases(country, config),
            "fact": fact,
            "centroid": [round(hint_lon, 3), round(hint_lat, 3)],
            "projection": projection,
            "lengthKm": int(round(km, -1)),
            "highSpeedKm": int(round(fast_km, -1)) if fast_km >= 10 else 0,
            "scale": scale,
            "layers": {
                "rail": encode(rail, projector, scale),
                "highspeed": encode(highspeed, projector, scale),
                "water": encode(water, projector, scale),
                "border": encode(border, projector, scale),
                "neighbours": encode(neighbours, projector, scale),
            },
            "cities": cities,
        }
        text = json.dumps(document, ensure_ascii=False, separators=(",", ":"))
        size = len(gzip.compress(text.encode("utf-8"), 9, mtime=0))
        if size <= SIZE_BUDGET * 0.95:
            break
        detail *= 1.3

    return {
        "text": text,
        "gzip": size,
        "km": km,
        "highSpeedKm": fast_km,
        "kept": kept_share,
        "population": country.population,
        "name": display_names(country, config)["en"],
        "fips": country.fips,
    }


# ----------------------------------------------------------- difficulty etc ---


def difficulty(built: dict[str, dict], config: dict) -> dict[str, int]:
    """1 easy, 2 medium, 3 hard, from fame, network size and high-speed lines."""

    def scaled(values: list[float]) -> np.ndarray:
        array = np.log10(np.maximum(values, 1.0))
        return (array - array.min()) / (np.ptp(array) or 1.0)

    codes = sorted(built)
    score = (
        0.5 * scaled([built[c]["population"] for c in codes])
        + 0.3 * scaled([built[c]["km"] for c in codes])
        + 0.2 * scaled([built[c]["highSpeedKm"] for c in codes])
    )
    order = [codes[i] for i in np.argsort(-score, kind="stable")]
    easy, hard = round(len(order) * 0.3), round(len(order) * 0.3)
    result = {}
    for rank, code in enumerate(order):
        result[code] = 1 if rank < easy else 3 if rank >= len(order) - hard else 2
    for code, level in config.get("difficulty", {}).items():
        if code in result:
            result[code] = level
    return result


def write_report(built: dict, levels: dict, config: dict, skipped: list) -> None:
    book = factbook_lengths()
    notes = config.get("deviation_notes", {})
    rows, flagged, unexplained = [], [], []
    for code in sorted(built, key=lambda c: built[c]["name"]):
        item = built[code]
        reference = book.get(item["fips"])
        deviation = None if not reference else (item["km"] - reference) / reference
        flag = ""
        if deviation is not None and abs(deviation) > 0.4:
            flagged.append(code)
            flag = notes.get(code, "**REVIEW**")
            if code not in notes:
                unexplained.append(code)
        rows.append(
            f"| {code} | {item['name']} | {item['km']:,.0f} | "
            f"{'–' if reference is None else f'{reference:,.0f}'} | "
            f"{'–' if deviation is None else f'{deviation:+.0%}'} | {item['highSpeedKm']:,.0f} | "
            f"{levels[code]} | {item['kept']:.0%} | {item['gzip'] / 1000:.1f} | {flag} |"
        )
    sizes = [item["gzip"] for item in built.values()]
    counts = {level: sum(1 for v in levels.values() if v == level) for level in (1, 2, 3)}
    lines = [
        "# Data validation report",
        "",
        "Generated by `pipeline/build.py`. Do not edit by hand.",
        "",
        f"- Eligible countries: **{len(built)}**",
        f"- Difficulty 1 / 2 / 3: {counts[1]} / {counts[2]} / {counts[3]}",
        f"- Largest file: {max(sizes) / 1000:.1f} KB gzipped (budget {SIZE_BUDGET / 1000:.0f} KB); "
        f"total {sum(sizes) / 1e6:.1f} MB",
        f"- Deviations over 40 % from the Factbook: {len(flagged)}, unexplained: {len(unexplained)}"
        + (f" ({', '.join(unexplained)})" if unexplained else ""),
        "",
        "Lengths are route kilometres after collapsing parallel tracks. Reference figures are the",
        "CIA World Factbook “Railways” totals, from the factbook.json mirror.",
        "“Drawn” is the share of the network left after removing spurs and specks.",
        "",
        "| ISO3 | Country | km | Factbook km | Difference | High-speed km | Difficulty | Drawn | KB gz | Note |",
        "| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |",
        *rows,
        "",
        "## Left out",
        "",
        "Countries with 100 km of railway or more that are not eligible:",
        "",
        *[f"- {name}: {reason}" for name, reason in sorted(skipped)],
        "",
    ]
    (HERE / "report.md").write_text("\n".join(lines), encoding="utf-8", newline="\n")
    print(f"eligible {len(built)}, difficulty {counts}, unexplained deviations: {unexplained}")


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--only", help="comma-separated ISO3 codes")
    parser.add_argument("--refresh-split", action="store_true")
    args = parser.parse_args()

    config = yaml.safe_load((HERE / "config.yaml").read_text(encoding="utf-8"))
    facts = yaml.safe_load((HERE / "facts.yaml").read_text(encoding="utf-8")) or {}
    print("loading boundaries and places")
    world = World(config)
    print("splitting railways by country")
    rail = split_by_country(world.countries, refresh=args.refresh_split)

    wanted = args.only.split(",") if args.only else sorted(rail)
    excluded = config.get("exclude", {})
    built, skipped = {}, []
    for iso3 in wanted:
        if iso3 not in rail:
            continue
        country = world.countries[iso3]
        # Cheap rejection: even counting every track it is too short.
        rough = sum(
            float(np.hypot(np.diff(c[:, 0]) * math.cos(math.radians(c[0, 1])), np.diff(c[:, 1])).sum())
            for c, _ in rail[iso3]
        ) * 111.0
        if rough < config["min_km"] and iso3 not in config.get("include", []):
            if rough >= 100:
                skipped.append((country.name_en, f"about {rough:,.0f} km of track"))
            continue
        if iso3 in excluded:
            skipped.append((country.name_en, excluded[iso3]))
            continue
        result = build_country(world, iso3, rail[iso3], facts)
        if result is None:
            skipped.append((country.name_en, f"under {config['min_km']} km of route"))
            continue
        built[iso3] = result
        print(f"  {iso3} {result['km']:8,.0f} km  {result['gzip'] / 1000:6.1f} KB", flush=True)

    levels = difficulty(built, config)

    countries_dir = DATA / "countries"
    countries_dir.mkdir(parents=True, exist_ok=True)
    for stale in countries_dir.glob("*.json"):
        stale.unlink()
    index = []
    for iso3 in sorted(built):
        payload = built[iso3]["text"].encode("utf-8")
        (countries_dir / f"{iso3}.json").write_bytes(payload)
        index.append(
            {"iso3": iso3, "difficulty": levels[iso3], "hash": hashlib.sha1(payload).hexdigest()[:10]}
        )

    def dump(path: Path, value) -> None:
        text = json.dumps(value, ensure_ascii=False, separators=(",", ":"))
        path.write_bytes(text.encode("utf-8"))

    dump(DATA / "index.json", {"countries": index})
    everyone = []
    for iso3, country in sorted(world.countries.items()):
        lon, lat = centroid_of(country)
        everyone.append(
            {
                "iso3": iso3,
                **display_names(country, config),
                "aliases": country_aliases(country, config),
                "lon": round(lon, 3),
                "lat": round(lat, 3),
            }
        )
    dump(DATA / "all-countries.json", everyone)
    write_report(built, levels, config, skipped)

    missing = [c for c in built if not facts.get(c)]
    if missing:
        print(f"no fact yet for: {', '.join(missing)}")
    too_big = [c for c, item in built.items() if item["gzip"] > SIZE_BUDGET]
    if too_big:
        print(f"over the size budget: {', '.join(too_big)}", file=sys.stderr)
        return 1
    gutted = [c for c, item in built.items() if item["kept"] < MIN_KEPT]
    if gutted:
        print(f"too much of the network removed: {', '.join(gutted)}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())

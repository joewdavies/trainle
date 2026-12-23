"""Build public/data/sea: the land around each country, so the map can draw the sea.

The sea is everything that is not land. Near the country the land is made of the
lines the game already draws, so the two always meet; further out it is Natural
Earth's land, coarser with distance. Reads the published countries and changes
none of them.

Usage:
  python pipeline/sea.py
  python pipeline/sea.py --only UKR,NLD
"""

from __future__ import annotations

import argparse
import gzip
import hashlib
import json
import math
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
import shapely
import yaml
from shapely.geometry import LineString, Point, Polygon, box, shape
from shapely.strtree import STRtree

import geodata
from build import DATA, HERE, Projector, encode, lines_of

RADIUS = 6_371_007.0
# Nothing within 30 degrees of the far side of the globe: the projection tears there.
EDGE = 2 * RADIUS * math.sin(math.radians(75))
# A country fails when this share of its window is on the wrong side of a line.
MAX_WRONG = 0.001
CASPIAN = Point(50.8, 41.76)

world: dict = {}


def polygons_of(geometry) -> list[Polygon]:
    if geometry.geom_type == "Polygon":
        return [] if geometry.is_empty else [geometry]
    return [p for part in getattr(geometry, "geoms", []) for p in polygons_of(part)]


def decode(lines: list[list[int]], scale: int) -> list[np.ndarray]:
    return [np.cumsum(np.array(line).reshape(-1, 2), axis=0) / scale for line in lines]


def load_world() -> None:
    """Once per process: the land in degrees, whole and coarse, and the lakes."""
    features = geodata._features("ne_10m_admin_0_countries_deu")
    land = shapely.unary_union([shape(f["geometry"]).buffer(0) for f in features])
    # The file leaves a few places to nobody (the Golan Heights). They are holes
    # in it, but not sea: the Caspian is the only one that is.
    parts = [
        Polygon(p.exterior, [r for r in p.interiors if Polygon(r).contains(CASPIAN)])
        for p in polygons_of(land)
    ]
    world["parts"] = [shapely.segmentize(p, 0.5) for p in parts]
    coarse = [q for p in parts for q in polygons_of(p.simplify(0.02))]
    world["coarse"] = [shapely.segmentize(p, 0.5) for p in coarse if p.area > 0.002]
    world["lakes"] = geodata.load_lakes(3)
    known = {lake.wkb for lake in world["lakes"]}
    world["small_lakes"] = [lake for lake in geodata.load_lakes(99) if lake.wkb not in known]


def project(parts: list[Polygon], projector: Projector) -> list[Polygon]:
    """Land in metres. Land around the opposite point of the globe comes out of
    the projection inside out."""
    globe = Point(0, 0).buffer(2 * RADIUS * 0.9999, 256)
    lon, lat = projector.inverse(np.zeros((1, 2)))[0]
    opposite = Point(lon - 180 if lon > 0 else lon + 180, -lat)
    out = []
    for part in parts:
        # A step along a coast close to that point turns into a leap across the map.
        if part.distance(opposite) < 5:
            part = shapely.segmentize(part, 0.01)
        moved = projector.geometry(part)
        if part.contains(opposite):
            inside = shapely.make_valid(Polygon(moved.exterior))
            out += polygons_of(globe.difference(inside))
        else:
            out += polygons_of(shapely.make_valid(moved))
    return out


def lakes_of(lakes: list, projector: Projector) -> list:
    return [shapely.make_valid(projector.geometry(lake)) for lake in lakes]


def join(shapes: list) -> shapely.Geometry:
    """Union that also closes the hairline where parts meet at 180 degrees."""
    return shapely.unary_union([s.buffer(1, 1) for s in shapes]).buffer(-1, 1)


def close_gaps(lines: list[LineString], frame, reach: float) -> list[LineString]:
    """Straight links from loose line ends to every line within reach.

    The nearest alone will not do: it is often an island off the coast that goes
    on. A link too many only splits a face in two.
    """
    tree = STRtree(lines)
    links = []
    for i, line in enumerate(lines):
        if line.is_closed:
            continue
        for end, other in ((line.coords[0], line.coords[-1]), (line.coords[-1], line.coords[0])):
            point = Point(end)
            if frame.distance(point) < 1:
                continue
            targets = [
                lines[j].interpolate(lines[j].project(point))
                for j in tree.query(point, predicate="dwithin", distance=reach)
                if j != i
            ]
            if point.distance(Point(other)) < reach and line.length > 3 * reach:
                targets.append(Point(other))
            links += [LineString([point, target]) for target in targets if target != point]
    return links


def near_land(drawn: list[LineString], truth, window, tolerance: float):
    """The faces between the drawn lines that are land in truth, and the share of
    the window they get wrong."""
    # Coasts the game does not draw: small islands, lakes, far-off own territory.
    covered = shapely.unary_union([line.buffer(tolerance * 4) for line in drawn])
    missing = [
        line.simplify(tolerance * 1.6, preserve_topology=False)
        for line in lines_of(shapely.line_merge(truth.boundary.difference(covered)))
    ]
    lines = drawn + [line for line in missing if line.length > 0]
    rough = truth.simplify(tolerance / 2)
    shapely.prepare(rough)
    best = None
    # Most gaps are narrow. One left open joins a whole country to the sea, so
    # reach further until the land is where it should be.
    for reach in (6, 10, 16, 25):
        links = close_gaps(lines, window.exterior, tolerance * reach)
        # On a grid of a centimetre, or a link can miss its line by a rounding error.
        noded = shapely.unary_union([*lines, *links, window.exterior], grid_size=0.01)
        faces = polygons_of(shapely.polygonize([noded]))
        land = shapely.unary_union([f for f in faces if f.intersection(rough).area > f.area / 2])
        # Where the two differ by more than line detail.
        wrong = land.symmetric_difference(rough).buffer(-tolerance * 3).area / window.area
        if best is None or wrong < best[1]:
            best = land, wrong
        if wrong < MAX_WRONG / 10:
            break
    return best


def without_specks(geometry, size: float) -> list[Polygon]:
    return [
        Polygon(p.exterior, [r for r in p.interiors if Polygon(r).area > size * size])
        for p in polygons_of(geometry)
        if p.area > size * size
    ]


def build_sea(iso3: str) -> dict:
    if not world:
        load_world()
    config = yaml.safe_load((HERE / "config.yaml").read_text(encoding="utf-8"))
    payload = (DATA / "countries" / f"{iso3}.json").read_bytes()
    data = json.loads(payload)
    scale, layers = data["scale"], data["layers"]
    rail = np.vstack(decode(layers["rail"] + layers["highspeed"], scale))
    # The projection build.py cut the lines in.
    projector = Projector(*data["centroid"])

    def drawn_lines(*names: str) -> list[LineString]:
        return [
            LineString(projector.forward(line)) for name in names for line in decode(layers[name], scale)
        ]

    rails = projector.forward(rail)
    border = shapely.MultiLineString(drawn_lines("border")).bounds
    extent = float(np.ptp(rails, axis=0).max())
    # Just inside the window build.py cut its lines to, so that they all reach its edge.
    # Whole metres, which the grid of `near_land` leaves alone: moved by a hair,
    # the edge would show as a line of sea.
    low = np.round(np.minimum(rails.min(axis=0), border[:2]) - extent * 0.58)
    high = np.round(np.maximum(rails.max(axis=0), border[2:]) + extent * 0.58)
    window = box(*low, *high)
    # The tolerance build.py drew the lines with, from the scale it chose.
    tolerance = 3 * 111_000 / scale * config["rail_detail"] / 900

    drawn = [
        part
        for line in drawn_lines("border", "neighbours", "water")
        for part in lines_of(line.intersection(window))
        if part.length > 0
    ]
    around = window.buffer(max(high - low) / 2, join_style="mitre")
    water = lakes_of(world["lakes"], projector)
    close = shapely.unary_union(drawn_lines("water")).buffer(tolerance * 2)
    for lake in lakes_of(world["small_lakes"], projector):
        # Smaller lakes only where the game outlines them.
        if lake.intersects(close) and lake.boundary.intersection(close).length > lake.length * 0.8:
            water.append(lake)
    water = shapely.unary_union([l for l in water if l.intersects(around)])
    detailed = [p for p in project(world["parts"], projector) if p.intersects(around)]
    truth_around = join([p.intersection(around) for p in detailed if not p.is_empty]).difference(water)

    truth = truth_around.intersection(window)
    land, wrong = near_land(drawn, truth, window, tolerance)

    pieces = without_specks(land, tolerance)
    far = None
    inner, level = window, 1
    size = (high - low) / 2
    while not inner.contains(Point(0, 0).buffer(EDGE)):
        grow = size * (2**level - 1)
        outer = box(*(low - grow), *(high + grow))
        if level > 1 and far is None:
            far = join(project(world["coarse"], projector))
            lakes = shapely.unary_union(lakes_of([l for l in world["lakes"] if l.area > 0.2], projector))
            far = far.difference(lakes).intersection(Point(0, 0).buffer(EDGE, 64))
        source = truth_around if level == 1 else far
        # Coarser quickly, but never so much that a sea closes up.
        detail = min(tolerance * 1.6 * 4**level, 100_000)
        ring = source.simplify(detail).intersection(outer.difference(inner))
        pieces += without_specks(ring, detail * 2)
        inner, level = outer, level + 1
    everything = shapely.unary_union(pieces)

    rings = []
    for polygon in polygons_of(everything):
        for ring in (polygon.exterior, *polygon.interiors):
            points = np.asarray(ring.coords)
            # Every ring runs clockwise, which to d3 means "this side of it".
            rings.append(points[::-1] if ring.is_ccw else points)
    encoded = [r for r in encode(rings, projector, scale) if len(r) >= 8]
    # The country file this land was made for, as index.json has it: with any
    # other, the two would not meet.
    made_for = hashlib.sha1(payload).hexdigest()[:10]
    text = json.dumps({"country": made_for, "land": encoded}, separators=(",", ":"))
    return {
        "iso3": iso3,
        "text": text,
        "gzip": len(gzip.compress(text.encode(), 9, mtime=0)),
        "wrong": wrong,
    }


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--only", help="comma-separated ISO3 codes")
    args = parser.parse_args()
    index = json.loads((DATA / "index.json").read_text(encoding="utf-8"))["countries"]
    wanted = args.only.split(",") if args.only else [c["iso3"] for c in index]
    folder = DATA / "sea"
    folder.mkdir(exist_ok=True)
    if not args.only:
        for stale in folder.glob("*.json"):
            if stale.stem not in wanted:
                stale.unlink()
    bad, total = [], 0
    with ProcessPoolExecutor(max_workers=min(12, len(wanted))) as pool:
        for sea in pool.map(build_sea, wanted):
            (folder / f"{sea['iso3']}.json").write_bytes(sea["text"].encode())
            total += sea["gzip"]
            if sea["wrong"] > MAX_WRONG:
                bad.append(sea["iso3"])
            print(f"  {sea['iso3']} {sea['gzip'] / 1000:5.1f} KB  wrong {sea['wrong']:.4%}", flush=True)
    print(f"total {total / 1e6:.2f} MB gzipped")
    if bad:
        print(f"the sea does not follow the lines: {', '.join(bad)}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())

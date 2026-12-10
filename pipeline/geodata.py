"""Boundaries, places and water.

Everything the rest of the pipeline knows about the source is in this module, so
another provider (for example GISCO) only needs to return the same structures.
"""

from __future__ import annotations

import json
from dataclasses import dataclass, field
from pathlib import Path

from shapely.geometry import MultiPolygon, Point, shape
from shapely.geometry.base import BaseGeometry
from shapely.ops import unary_union

CACHE = Path(__file__).resolve().parent / "cache"

# Natural Earth's own codes where they differ from ISO 3166-1 alpha-3.
CODE_FIXES = {"KOS": "XKX", "PSX": "PSE", "SDS": "SSD", "SAH": "ESH", "ALD": "ALA"}
# Features folded into another country.
MERGE_INTO = {
    "SOL": "SOM",
    "CYN": "CYP",
    "CNM": "CYP",
    "ESB": "CYP",
    "WSB": "CYP",
    "KAB": "KAZ",
    "USG": "CUB",
}
# Uninhabited or indeterminate features that are not a sensible guess.
DROP = {"KAS", "SPI", "BRT", "PGA", "BJN", "SER", "SCR", "BRI", "CLP", "ATC", "CSI", "IOA"}
CRIMEA = Point(34.1, 44.95)


@dataclass
class Country:
    iso3: str
    name_en: str
    name_es: str
    geometry: BaseGeometry
    population: float
    fips: str
    alt_names: list[str] = field(default_factory=list)


@dataclass
class Place:
    name: str  # Natural Earth's own name, used to match config entries
    name_en: str
    name_es: str
    name_fr: str
    name_de: str
    iso3: str
    lon: float
    lat: float
    population: float
    capital: bool


def _features(name: str) -> list[dict]:
    with open(CACHE / f"{name}.geojson", encoding="utf-8") as handle:
        return json.load(handle)["features"]


def _parts(geometry: BaseGeometry) -> list[BaseGeometry]:
    return list(getattr(geometry, "geoms", [geometry]))


def load_countries() -> dict[str, Country]:
    countries: dict[str, Country] = {}
    merged: dict[str, list[BaseGeometry]] = {}
    for feature in _features("ne_10m_admin_0_countries_deu"):
        p = feature["properties"]
        code = p["ADM0_A3"]
        if code in DROP:
            continue
        geometry = shape(feature["geometry"]).buffer(0)
        if code in MERGE_INTO:
            merged.setdefault(MERGE_INTO[code], []).append(geometry)
            continue
        iso3 = CODE_FIXES.get(code, code)
        alt = [p.get(k) for k in ("ADMIN", "NAME", "NAME_LONG", "NAME_SORT", "FORMAL_EN", "NAME_ES")]
        countries[iso3] = Country(
            iso3=iso3,
            name_en=p["NAME_EN"] or p["ADMIN"],
            name_es=p["NAME_ES"] or p["NAME_EN"] or p["ADMIN"],
            geometry=geometry,
            population=float(p.get("POP_EST") or 0),
            fips=p.get("FIPS_10") or "",
            alt_names=[a for a in alt if a],
        )
    for iso3, geometries in merged.items():
        countries[iso3].geometry = unary_union([countries[iso3].geometry, *geometries])

    # Natural Earth shows de facto control; follow the UN position for Crimea.
    russia = _parts(countries["RUS"].geometry)
    crimea = [part for part in russia if part.contains(CRIMEA)]
    if crimea:
        countries["RUS"].geometry = MultiPolygon([p for p in russia if p not in crimea])
        countries["UKR"].geometry = unary_union([countries["UKR"].geometry, *crimea])
    return countries


def load_places() -> list[Place]:
    places = []
    for feature in _features("ne_10m_populated_places"):
        p = feature["properties"]
        code = p["ADM0_A3"]
        iso3 = MERGE_INTO.get(code, CODE_FIXES.get(code, code))
        lon, lat = feature["geometry"]["coordinates"][:2]
        if p["ADM0_A3"] == "RUS" and 32 < lon < 37 and 44 < lat < 46.3:
            iso3 = "UKR"
        places.append(
            Place(
                name=p["NAME"],
                name_en=p.get("NAME_EN") or p["NAME"],
                name_es=p.get("NAME_ES") or p.get("NAME_EN") or p["NAME"],
                name_fr=p.get("NAME_FR") or p.get("NAME_EN") or p["NAME"],
                name_de=p.get("NAME_DE") or p.get("NAME_EN") or p["NAME"],
                iso3=iso3,
                lon=lon,
                lat=lat,
                population=float(p.get("POP_MAX") or 0),
                capital=p["FEATURECLA"] == "Admin-0 capital",
            )
        )
    return places


def load_coastline() -> list[BaseGeometry]:
    return [shape(f["geometry"]) for f in _features("ne_10m_coastline")]


def load_lakes(max_rank: int = 3) -> list[BaseGeometry]:
    """Lakes; the default is the large ones only."""
    return [
        shape(f["geometry"]).buffer(0)
        for f in _features("ne_10m_lakes")
        if f["properties"]["scalerank"] <= max_rank
    ]


def load_rivers(max_rank: int = 5) -> list[BaseGeometry]:
    """Rivers, used where a country has no coast and few lakes."""
    return [
        shape(f["geometry"])
        for f in _features("ne_10m_rivers_lake_centerlines")
        if f["geometry"] and f["properties"]["scalerank"] <= max_rank
    ]

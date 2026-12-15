#!/usr/bin/env python3
"""Add Zambia land cover, water vectors, and point labels.

Does not invent coordinates, classes, or sites. Reads:
  ESA WorldCover 2021 v200 Map.tif tiles (class values and the file colormap)
    https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/
  Natural Earth 1:10m lakes and rivers (public domain)
  the same city, MRDS, and ZESCO files as scripts/build-zambia-map.py

Writes public/data/zambia-cover.png and updates src/data/zambia-map.json.
"""

from __future__ import annotations

import csv
import json
import os
import subprocess
from collections import Counter
from pathlib import Path

import numpy as np
import rasterio
from PIL import Image
from rasterio.enums import Resampling
from rasterio.features import rasterize
from rasterio.transform import from_origin
from rasterio.windows import from_bounds
from shapely.geometry import LineString, MultiLineString, mapping, shape
from shapely.geometry.base import BaseGeometry

ROOT = Path(__file__).resolve().parents[1]
SRC = Path(os.environ.get("ZAMBIA_SRC_DIR", "/tmp/zm-src"))
OUT_JSON = ROOT / "src" / "data" / "zambia-map.json"
OUT_PNG = ROOT / "public" / "data" / "zambia-cover.png"
TOPO = ROOT / "public" / "countries-110m.json"
RES = 0.01

WORLDCOVER = (
    "https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/"
    "ESA_WorldCover_10m_2021_v200_{tile}_Map.tif"
)

# Official WorldCover class names. Russian labels are the UI names of those classes.
CLASS_NAMES = {
    10: ("Tree cover", "Древесный покров"),
    20: ("Shrubland", "Кустарник"),
    30: ("Grassland", "Травяной покров"),
    40: ("Cropland", "Пашня"),
    50: ("Built-up", "Застройка"),
    60: ("Bare / sparse vegetation", "Редкая растительность"),
    70: ("Snow and ice", "Снег и лед"),
    80: ("Permanent water bodies", "Постоянные водоемы"),
    90: ("Herbaceous wetland", "Травяное болото"),
    95: ("Mangroves", "Мангры"),
    100: ("Moss and lichen", "Мох и лишайник"),
}

COMMODITY_RU = {
    "Copper": "медь",
    "Cobalt": "кобальт",
    "Lead": "свинец",
    "Zinc": "цинк",
    "Silver": "серебро",
    "Gold": "золото",
    "Iron": "железо",
    "Manganese": "марганец",
    "Vanadium": "ванадий",
    "Cadmium": "кадмий",
    "Sulfur": "сера",
    "Sulfur-Pyrite": "серный колчедан",
    "Sulfuric Acid": "серная кислота",
    "Talc-Soapstone": "тальк",
    "Uranium": "уран",
    "Beryllium": "бериллий",
    "Refiner": "рафинирование",
    "Smelter": "плавка",
}

STATUS_RU = {"Producer": "действующий", "Past Producer": "бывший"}
FUEL_RU = {"Hydro": "гидро", "Oil": "жидкое топливо"}
CITY_ROLE = {
    "Admin-0 capital": "столица",
    "Admin-1 capital": "центр провинции",
    "Admin-1 region capital": "центр провинции",
    "Populated place": "населенный пункт",
}


def load_outline() -> dict:
    dest = Path("/tmp/zm-outline.json")
    script = """
import { readFileSync, writeFileSync } from 'node:fs'
import { feature } from 'topojson-client'
const raw = JSON.parse(readFileSync(process.env.ZAMBIA_TOPO, 'utf8'))
const collection = feature(raw, raw.objects.countries)
const match = collection.features.find((item) => String(item.id) === '894')
if (!match) throw new Error('countries-110m has no feature 894')
writeFileSync(process.env.ZAMBIA_OUTLINE, JSON.stringify(match.geometry))
"""
    env = os.environ.copy()
    env["ZAMBIA_TOPO"] = str(TOPO)
    env["ZAMBIA_OUTLINE"] = str(dest)
    subprocess.run(
        ["node", "--input-type=module", "-e", script],
        cwd=ROOT,
        env=env,
        check=True,
    )
    return json.loads(dest.read_text())


def hex_color(rgba: tuple[int, int, int, int]) -> str:
    red, green, blue, _alpha = rgba
    return f"#{red:02x}{green:02x}{blue:02x}"


def build_cover(country: BaseGeometry) -> dict:
    minx, miny, maxx, maxy = country.bounds
    west = np.floor((minx - RES) / RES) * RES
    north = np.ceil((maxy + RES) / RES) * RES
    east = np.ceil((maxx + RES) / RES) * RES
    south = np.floor((miny - RES) / RES) * RES
    width = int(round((east - west) / RES))
    height = int(round((north - south) / RES))
    mosaic = np.zeros((height, width), dtype=np.uint8)
    colormap: dict[int, tuple[int, int, int, int]] = {}

    # WorldCover tiles are 3 by 3 degrees, named by the southwest corner.
    lon = int(np.floor(minx / 3.0) * 3)
    lat0 = int(np.floor(miny / 3.0) * 3)
    while lon < maxx:
        lat = lat0
        while lat < maxy:
            if lon + 3 < minx or lat + 3 < miny:
                lat += 3
                continue
            tile = f"S{abs(lat):02d}E{lon:03d}"
            url = WORLDCOVER.format(tile=tile)
            with rasterio.open(url) as src:
                left = max(float(west), src.bounds.left)
                right = min(float(east), src.bounds.right)
                bottom = max(float(south), src.bounds.bottom)
                top = min(float(north), src.bounds.top)
                if right <= left or top <= bottom:
                    lat += 3
                    continue
                window = from_bounds(left, bottom, right, top, src.transform)
                col0 = int(round((left - west) / RES))
                col1 = int(round((right - west) / RES))
                row0 = int(round((north - top) / RES))
                row1 = int(round((north - bottom) / RES))
                # One 10 m sample per 0.01 degree cell looks speckled, and the
                # map then smooth-scales that speckle into a smeared repeat.
                # Mode is the class that actually covers most of the cell.
                data = src.read(
                    1,
                    window=window,
                    out_shape=(max(1, row1 - row0), max(1, col1 - col0)),
                    resampling=Resampling.mode,
                )
                data = np.asarray(data, dtype=np.uint8)
                row1 = min(height, row0 + data.shape[0])
                col1 = min(width, col0 + data.shape[1])
                mosaic[row0:row1, col0:col1] = data[: row1 - row0, : col1 - col0]
                if not colormap:
                    colormap = {int(key): tuple(value) for key, value in src.colormap(1).items()}
            print(f"cover tile {tile}")
            lat += 3
        lon += 3

    transform = from_origin(float(west), float(north), RES, RES)
    mask = rasterize(
        [(country, 1)],
        out_shape=(height, width),
        transform=transform,
        fill=0,
        dtype=np.uint8,
        all_touched=True,
    )
    mosaic[mask == 0] = 0
    present = Counter(int(value) for value in mosaic.ravel() if int(value) != 0)
    rgba = np.zeros((height, width, 4), dtype=np.uint8)
    classes = []
    for code, count in sorted(present.items()):
        color = colormap.get(code)
        if not color or color[3] == 0:
            raise SystemExit(f"WorldCover class {code} has no color in the file colormap")
        rgba[mosaic == code] = color
        english, russian = CLASS_NAMES.get(code, (f"code {code}", f"код {code}"))
        classes.append(
            {
                "code": code,
                "name": english,
                "label": russian,
                "color": hex_color(color),
                "pixels": int(count),
            }
        )
        print(f"class {code} {english} {hex_color(color)} pixels {count}")

    OUT_PNG.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(rgba, mode="RGBA").save(OUT_PNG, optimize=True)
    print(f"cover image {width}x{height}")
    return {
        "href": "/data/zambia-cover.png",
        "west": float(west),
        "south": float(south),
        "east": float(east),
        "north": float(north),
        "classes": classes,
    }


def round_coords(value, digits: int = 5):
    if isinstance(value, (list, tuple)):
        if value and isinstance(value[0], (int, float)):
            return [round(float(item), digits) for item in value[:2]]
        return [round_coords(item, digits) for item in value]
    return value


def clipped_parts(geom: BaseGeometry, kind: str) -> list[dict]:
    pieces = []
    if geom.is_empty:
        return pieces
    if geom.geom_type == "GeometryCollection":
        for part in geom.geoms:
            pieces.extend(clipped_parts(part, kind))
        return pieces
    if kind == "line" and geom.geom_type in {"LineString", "MultiLineString"}:
        lines = [geom] if geom.geom_type == "LineString" else list(geom.geoms)
        for line in lines:
            coords = round_coords(list(line.coords))
            deduped = [coords[0]]
            for item in coords[1:]:
                if item != deduped[-1]:
                    deduped.append(item)
            if len(deduped) >= 2:
                pieces.append({"type": "LineString", "coordinates": deduped})
    if kind == "poly" and geom.geom_type in {"Polygon", "MultiPolygon"}:
        raw = mapping(geom)
        raw["coordinates"] = round_coords(raw["coordinates"])
        pieces.append(raw)
    return pieces


def shape_lines(shp) -> BaseGeometry | None:
    points = shp.points
    if len(points) < 2:
        return None
    parts = list(shp.parts) + [len(points)]
    lines = []
    for index in range(len(parts) - 1):
        chunk = points[parts[index] : parts[index + 1]]
        if len(chunk) >= 2:
            lines.append(LineString(chunk))
    if not lines:
        return None
    return lines[0] if len(lines) == 1 else MultiLineString(lines)


def shape_polygon(shp) -> BaseGeometry | None:
    if not shp.points:
        return None
    return shape(shp.__geo_interface__)


def water_label(record) -> str:
    russian = str(record["name_ru"] or "").strip()
    english = str(record["name"] or "").strip()
    if russian and english and russian != english:
        return russian
    return russian or english


def collect_water(country: BaseGeometry) -> tuple[list[dict], list[dict]]:
    import shapefile

    minx, miny, maxx, maxy = country.bounds
    lakes = []
    reader = shapefile.Reader(str(SRC / "phys" / "ne_10m_lakes"))
    for index in range(len(reader)):
        shp = reader.shape(index)
        box = shp.bbox
        if box[2] < minx or box[0] > maxx or box[3] < miny or box[1] > maxy:
            continue
        geom = shape_polygon(shp)
        if geom is None:
            continue
        label = water_label(reader.record(index))
        for part in clipped_parts(geom.intersection(country), "poly"):
            lakes.append(feature(label, part, "lake"))
    rivers = []
    reader = shapefile.Reader(str(SRC / "phys" / "ne_10m_rivers_lake_centerlines"))
    for index in range(len(reader)):
        shp = reader.shape(index)
        box = shp.bbox
        if box[2] < minx or box[0] > maxx or box[3] < miny or box[1] > maxy:
            continue
        geom = shape_lines(shp)
        if geom is None:
            continue
        label = water_label(reader.record(index))
        for part in clipped_parts(geom.intersection(country), "line"):
            rivers.append(feature(label, part, "river"))
    lakes.sort(key=lambda item: item["properties"]["label"])
    rivers.sort(key=lambda item: item["properties"]["label"])
    return lakes, rivers


def feature(label: str, geometry: dict, kind: str, **extra) -> dict:
    properties = {"label": label, "title": label, "kind": kind, "detail": "", "status": ""}
    properties.update(extra)
    return {"type": "Feature", "properties": properties, "geometry": geometry}


def translate_commodities(*fields: str) -> str:
    tokens: list[str] = []
    seen: set[str] = set()
    for field in fields:
        for raw in field.split(","):
            token = raw.strip()
            if not token or token in seen:
                continue
            seen.add(token)
            tokens.append(COMMODITY_RU.get(token, token))
    return ", ".join(tokens)


def enrich_points(data: dict) -> None:
    cities = json.loads((SRC / "ne_50m_populated_places.geojson").read_text())
    by_name = {}
    for item in cities["features"]:
        props = item["properties"]
        if props.get("ADM0_A3") != "ZMB":
            continue
        role = CITY_ROLE.get(str(props.get("FEATURECLA") or ""), str(props.get("FEATURECLA") or ""))
        by_name[str(props.get("NAME"))] = role
    for item in data["cities"]:
        title = item["properties"]["title"]
        english = title[title.rfind("(") + 1 : -1] if "(" in title else title
        item["properties"]["kind"] = "city"
        item["properties"]["detail"] = by_name[english]
        item["properties"]["status"] = ""
        item["properties"]["id"] = f"city-{english}"

    plants = {}
    with (SRC / "gppd.csv").open(newline="", encoding="utf-8") as handle:
        for row in csv.DictReader(handle):
            if (row.get("country") or "").strip() != "ZMB":
                continue
            if (row.get("owner") or "").strip() != "ZESCO":
                continue
            plant_id = (row.get("gppd_idnr") or "").strip()
            fuel = (row.get("primary_fuel") or "").strip()
            capacity = (row.get("capacity_mw") or "").strip()
            fuel_ru = FUEL_RU.get(fuel, fuel)
            detail = fuel_ru
            if capacity:
                detail = f"{fuel_ru}, {capacity} МВт"
            plants[plant_id] = ((row.get("name") or "").strip(), detail)
    for item in data["infrastructure"]:
        plant_id = item["properties"]["title"].split(", ")[-1]
        name, detail = plants[plant_id]
        item["properties"]["kind"] = "plant"
        item["properties"]["label"] = name
        item["properties"]["detail"] = detail
        item["properties"]["status"] = ""
        item["properties"]["id"] = f"plant-{plant_id}"

    reserves = {}
    with (SRC / "mrds.csv").open(newline="", encoding="utf-8", errors="replace") as handle:
        for row in csv.DictReader(handle):
            if (row.get("country") or "").strip() != "Zambia":
                continue
            status = (row.get("dev_stat") or "").strip()
            if status not in STATUS_RU:
                continue
            dep_id = (row.get("dep_id") or "").strip()
            detail = translate_commodities(
                row.get("commod1") or "",
                row.get("commod2") or "",
                row.get("commod3") or "",
            )
            reserves[dep_id] = ((row.get("site_name") or "").strip() or dep_id, detail, STATUS_RU[status])
    for item in data["reserves"]:
        title = item["properties"]["title"]
        dep_id = title.split("MRDS ")[-1].strip()
        name, detail, status = reserves[dep_id]
        item["properties"]["kind"] = "reserve"
        item["properties"]["label"] = name
        item["properties"]["detail"] = detail
        item["properties"]["status"] = status
        item["properties"]["id"] = f"mrds-{dep_id}"


def main() -> None:
    country = shape(load_outline())
    if not country.is_valid:
        country = country.make_valid()
    data = json.loads(OUT_JSON.read_text())
    data["cover"] = build_cover(country)
    lakes, rivers = collect_water(country)
    data["lakes"] = lakes
    data["rivers"] = rivers
    enrich_points(data)
    named_lakes = sorted({item["properties"]["label"] for item in lakes if item["properties"]["label"]})
    named_rivers = sorted({item["properties"]["label"] for item in rivers if item["properties"]["label"]})
    print(f"lakes {len(lakes)} named {named_lakes}")
    print(f"rivers {len(rivers)} named {named_rivers}")
    OUT_JSON.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n")
    print(f"wrote {OUT_JSON}")


if __name__ == "__main__":
    main()

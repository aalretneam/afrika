#!/usr/bin/env python3
"""Build Zambia map layers from published files. Does not invent coordinates.

Reads a local cache (ZAMBIA_SRC_DIR, default /tmp/zm-src) and writes:
  src/data/zambia-map.json
  public/data/zambia-relief.png

Sources, all fetched before this script runs:
  Natural Earth GRAY_50M_SR_W (public domain), world file in the zip
    https://naturalearth.s3.amazonaws.com/50m_raster/GRAY_50M_SR_W.zip
  Natural Earth ne_10m_roads and ne_10m_railroads (public domain)
    https://www.naturalearthdata.com/downloads/10m-cultural-vectors/
  Natural Earth ne_50m_populated_places v5.1.2 (public domain)
    https://www.naturalearthdata.com/downloads/50m-cultural-vectors/
  USGS MRDS flat CSV, access constraints none
    https://mrdata.usgs.gov/mrds/mrds-csv.zip
  Global Power Plant Database v1.3.0, CC BY 4.0
    https://raw.githubusercontent.com/wri/global-power-plant-database/master/output_database/global_power_plant_database.csv

Filters:
  roads: min_zoom == 3.0, then intersection with the Zambia polygon
  railroads: disp_scale == 1:80m, then the same intersection
  cities: ADM0_A3 == ZMB (every place in that file, labels from NAME_RU)
  reserves: country == Zambia and dev_stat in {Producer, Past Producer}
  infrastructure: country == ZMB and owner == ZESCO
  relief: pixel window of the world file that covers the polygon bbox,
    grayscale, brightness stretched to percentiles 2 and 98 of that crop

The country outline is feature id 894 in public/countries-110m.json.
Land cover, lakes, rivers, and the Russian point labels are added by
scripts/build-zambia-cover.py, which updates this JSON after the geometry exists.
Points stay even if the coarse outline leaves them just outside.
Line vertices on the border are the computed intersection, rounded to 6 decimals.
"""

from __future__ import annotations

import csv
import json
import math
import os
import subprocess
import zipfile
from pathlib import Path

from PIL import Image
from shapely.geometry import LineString, MultiLineString, shape
from shapely.geometry.base import BaseGeometry

ROOT = Path(__file__).resolve().parents[1]
SRC = Path(os.environ.get("ZAMBIA_SRC_DIR", "/tmp/zm-src"))
OUT_JSON = ROOT / "src" / "data" / "zambia-map.json"
OUT_PNG = ROOT / "public" / "data" / "zambia-relief.png"
TOPO = ROOT / "public" / "countries-110m.json"

ROAD_MIN_ZOOM = 3.0
RAIL_DISP_SCALE = "1:80m"
RESERVE_STATUS = {"Producer", "Past Producer"}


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


def json_number(token: str) -> float:
    token = token.strip()
    if not token:
        raise ValueError("empty coordinate")
    value = float(token)
    if not math.isfinite(value):
        raise ValueError(token)
    return value


def point_feature(title: str, lon: float, lat: float, label: str = "") -> dict:
    return {
        "type": "Feature",
        "properties": {"title": title, "label": label},
        "geometry": {"type": "Point", "coordinates": [lon, lat]},
    }


def line_feature(title: str, coords: list[list[float]]) -> dict:
    return {
        "type": "Feature",
        "properties": {"title": title, "label": ""},
        "geometry": {"type": "LineString", "coordinates": coords},
    }


def shape_lines(shp) -> list[LineString]:
    points = shp.points
    if not points:
        return []
    parts = list(shp.parts) + [len(points)]
    lines: list[LineString] = []
    for index in range(len(parts) - 1):
        chunk = points[parts[index] : parts[index + 1]]
        if len(chunk) >= 2:
            lines.append(LineString(chunk))
    return lines


def iter_lines(geom: BaseGeometry):
    if geom.is_empty:
        return
    kind = geom.geom_type
    if kind == "LineString":
        yield geom
    elif kind == "MultiLineString":
        yield from geom.geoms
    elif kind == "GeometryCollection":
        for part in geom.geoms:
            yield from iter_lines(part)


def clipped_lines(geom: BaseGeometry, country: BaseGeometry) -> list[list[list[float]]]:
    pieces: list[list[list[float]]] = []
    for line in iter_lines(geom.intersection(country)):
        coords = [[round(x, 6), round(y, 6)] for x, y in line.coords]
        deduped = [coords[0]]
        for item in coords[1:]:
            if item != deduped[-1]:
                deduped.append(item)
        if len(deduped) >= 2:
            pieces.append(deduped)
    return pieces


def collect_corridors(country: BaseGeometry) -> list[dict]:
    import shapefile

    features: list[dict] = []
    roads = shapefile.Reader(str(SRC / "ne_10m_roads" / "ne_10m_roads"))
    minx, miny, maxx, maxy = country.bounds
    for index in range(len(roads)):
        shp = roads.shape(index)
        box = shp.bbox
        if box[2] < minx or box[0] > maxx or box[3] < miny or box[1] > maxy:
            continue
        record = roads.record(index)
        if float(record["min_zoom"]) != ROAD_MIN_ZOOM:
            continue
        lines = shape_lines(shp)
        if not lines:
            continue
        geom = lines[0] if len(lines) == 1 else MultiLineString(lines)
        for coords in clipped_lines(geom, country):
            features.append(line_feature("Road, min_zoom 3", coords))

    rails = shapefile.Reader(str(SRC / "ne_10m_railroads" / "ne_10m_railroads"))
    for index in range(len(rails)):
        shp = rails.shape(index)
        box = shp.bbox
        if box[2] < minx or box[0] > maxx or box[3] < miny or box[1] > maxy:
            continue
        record = rails.record(index)
        if str(record["disp_scale"]).strip() != RAIL_DISP_SCALE:
            continue
        lines = shape_lines(shp)
        if not lines:
            continue
        geom = lines[0] if len(lines) == 1 else MultiLineString(lines)
        for coords in clipped_lines(geom, country):
            features.append(line_feature("Railroad, disp_scale 1:80m", coords))

    features.sort(key=lambda item: (item["properties"]["title"], item["geometry"]["coordinates"][0]))
    return features


def collect_cities() -> list[dict]:
    data = json.loads((SRC / "ne_50m_populated_places.geojson").read_text())
    features = []
    for item in data["features"]:
        props = item["properties"]
        if props.get("ADM0_A3") != "ZMB":
            continue
        lon, lat = item["geometry"]["coordinates"]
        name_ru = str(props.get("NAME_RU") or "").strip()
        name = str(props.get("NAME") or "").strip()
        if not name_ru or not name:
            raise SystemExit(f"city missing a published name: {props.get('NAME')!r}")
        title = name if name_ru == name else f"{name_ru} ({name})"
        features.append(point_feature(title, float(lon), float(lat), name_ru))
    features.sort(key=lambda item: item["properties"]["title"])
    if len(features) != 6:
        raise SystemExit(f"expected 6 Natural Earth places for ZMB, got {len(features)}")
    return features


def collect_reserves() -> list[dict]:
    features = []
    skipped = 0
    with (SRC / "mrds.csv").open(newline="", encoding="utf-8", errors="replace") as handle:
        for row in csv.DictReader(handle):
            if (row.get("country") or "").strip() != "Zambia":
                continue
            status = (row.get("dev_stat") or "").strip()
            if status not in RESERVE_STATUS:
                continue
            lat_token = (row.get("latitude") or "").strip()
            lon_token = (row.get("longitude") or "").strip()
            if not lat_token or not lon_token:
                skipped += 1
                print(f"skip reserve without coordinates: {row.get('site_name')!r} {row.get('dep_id')}")
                continue
            name = (row.get("site_name") or "").strip()
            dep_id = (row.get("dep_id") or "").strip()
            commodity = (row.get("commod1") or "").strip()
            bits = [name or dep_id, status]
            if commodity:
                bits.append(commodity)
            if dep_id:
                bits.append(f"MRDS {dep_id}")
            features.append(point_feature(", ".join(bits), json_number(lon_token), json_number(lat_token)))
    if skipped:
        print(f"reserves skipped for missing coordinates: {skipped}")
    features.sort(key=lambda item: item["properties"]["title"])
    if not features:
        raise SystemExit("no MRDS producer or past producer rows")
    return features


def collect_plants() -> list[dict]:
    features = []
    with (SRC / "gppd.csv").open(newline="", encoding="utf-8") as handle:
        for row in csv.DictReader(handle):
            if (row.get("country") or "").strip() != "ZMB":
                continue
            if (row.get("owner") or "").strip() != "ZESCO":
                continue
            name = (row.get("name") or "").strip()
            fuel = (row.get("primary_fuel") or "").strip()
            capacity = (row.get("capacity_mw") or "").strip()
            plant_id = (row.get("gppd_idnr") or "").strip()
            bits = [name, fuel]
            if capacity:
                bits.append(f"{capacity} MW")
            if plant_id:
                bits.append(plant_id)
            features.append(
                point_feature(
                    ", ".join(bit for bit in bits if bit),
                    json_number(row["longitude"]),
                    json_number(row["latitude"]),
                )
            )
    features.sort(key=lambda item: item["properties"]["title"])
    if len(features) != 12:
        raise SystemExit(f"expected 12 ZESCO plants, got {len(features)}")
    return features


def ensure_relief_files() -> tuple[Path, Path]:
    folder = SRC / "gray"
    tif = folder / "GRAY_50M_SR_W.tif"
    tfw = folder / "GRAY_50M_SR_W.tfw"
    if tif.exists() and tfw.exists():
        return tif, tfw
    folder.mkdir(parents=True, exist_ok=True)
    archive = SRC / "GRAY_50M_SR_W.zip"
    with zipfile.ZipFile(archive) as bundle:
        bundle.extract("GRAY_50M_SR_W.tif", folder)
        bundle.extract("GRAY_50M_SR_W.tfw", folder)
    return tif, tfw


def build_relief(country: BaseGeometry) -> dict:
    tif, tfw = ensure_relief_files()
    values = [float(line) for line in tfw.read_text().split()]
    if len(values) != 6:
        raise SystemExit(f"world file has {len(values)} values")
    pixel_x, rot_y, rot_x, pixel_y, origin_x, origin_y = values
    if pixel_x <= 0 or pixel_y >= 0 or abs(rot_x) > 1e-12 or abs(rot_y) > 1e-12:
        raise SystemExit(f"unexpected world file: {values}")

    Image.MAX_IMAGE_PIXELS = None
    image = Image.open(tif)
    width, height = image.size
    west_edge0 = origin_x - pixel_x / 2
    north_edge0 = origin_y - pixel_y / 2
    minx, miny, maxx, maxy = country.bounds
    minx -= pixel_x
    maxx += pixel_x
    miny -= abs(pixel_y)
    maxy += abs(pixel_y)

    def col_of(lon: float) -> int:
        return math.floor((lon - west_edge0) / pixel_x)

    def row_of(lat: float) -> int:
        return math.floor((lat - north_edge0) / pixel_y)

    col0 = max(0, col_of(minx))
    col1 = min(width - 1, col_of(maxx))
    row0 = max(0, row_of(maxy))
    row1 = min(height - 1, row_of(miny))
    if col1 <= col0 or row1 <= row0:
        raise SystemExit(f"empty relief window {col0, row0, col1, row1}")

    crop = image.crop((col0, row0, col1 + 1, row1 + 1))
    if crop.mode != "L":
        crop = crop.convert("L")
    histogram = crop.histogram()
    total = sum(histogram)

    def percentile(fraction: float) -> int:
        need = total * fraction
        seen = 0
        for level, count in enumerate(histogram):
            seen += count
            if seen >= need:
                return level
        return 255

    low = percentile(0.02)
    high = percentile(0.98)
    stretched = high > low and not (low == 0 and high == 255)
    if stretched:
        table = []
        span = high - low
        for level in range(256):
            if level <= low:
                table.append(0)
            elif level >= high:
                table.append(255)
            else:
                table.append(round((level - low) * 255 / span))
        crop = crop.point(table)

    OUT_PNG.parent.mkdir(parents=True, exist_ok=True)
    crop.save(OUT_PNG, optimize=True)
    print(
        f"relief {crop.size[0]}x{crop.size[1]} mode-in {image.mode} "
        f"p2={low} p98={high} stretched={stretched}"
    )
    return {
        "href": "/data/zambia-relief.png",
        "west": west_edge0 + col0 * pixel_x,
        "north": north_edge0 + row0 * pixel_y,
        "east": west_edge0 + (col1 + 1) * pixel_x,
        "south": north_edge0 + (row1 + 1) * pixel_y,
        "stretched": stretched,
    }


def warn_outside(label: str, features: list[dict], country: BaseGeometry) -> None:
    minx, miny, maxx, maxy = country.bounds
    for item in features:
        lon, lat = item["geometry"]["coordinates"]
        if lon < minx - 0.75 or lon > maxx + 0.75 or lat < miny - 0.75 or lat > maxy + 0.75:
            print(f"outside outline bbox: {label}: {item['properties']['title']} {lon} {lat}")


def main() -> None:
    geometry = load_outline()
    country = shape(geometry)
    if not country.is_valid:
        country = country.make_valid()
        print("outline was invalid; used make_valid")
    print(f"outline {country.geom_type} bounds {tuple(round(v, 5) for v in country.bounds)}")

    cities = collect_cities()
    plants = collect_plants()
    reserves = collect_reserves()
    corridors = collect_corridors(country)
    relief = build_relief(country)
    warn_outside("city", cities, country)
    warn_outside("plant", plants, country)
    warn_outside("reserve", reserves, country)

    roads = sum(1 for item in corridors if item["properties"]["title"].startswith("Road"))
    rails = len(corridors) - roads
    print(f"cities {len(cities)} plants {len(plants)} reserves {len(reserves)} roads {roads} rails {rails}")
    for item in cities:
        print(" city", item["properties"]["title"])
    for item in plants:
        print(" plant", item["properties"]["title"])
    if not corridors:
        raise SystemExit("no corridor lines inside the Zambia outline")

    payload = {
        "relief": relief,
        "corridors": corridors,
        "reserves": reserves,
        "cities": cities,
        "infrastructure": plants,
    }
    OUT_JSON.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n")
    print(f"wrote {OUT_JSON} and {OUT_PNG}")


if __name__ == "__main__":
    main()

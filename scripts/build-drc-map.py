#!/usr/bin/env python3
"""Build DRC atlas layers from Natural Earth, WRI plants, USGS MRDS, Esri imagery.

Does not invent coordinates. Reads /tmp/drc-src (DRC_SRC_DIR).
Writes public/geo/drc.json, public/geo/drc-shade.webp, public/data/drc-*.
Natural Earth admin-1 for COD still has the 11 pre-2015 provinces; that
limit is published on the map sources panel.

The displayed terrain is the Mapzen Terrarium shade from
scripts/build-drc-shade.cjs, the same elevation model as the Zambia atlas.
Satellite density is raised by scripts/build-drc-satellite.py to two samples
per 0.01 degree, matching Zambia. This script still writes a Natural Earth
overview shade as a fallback if those later steps have not been run.
"""

from __future__ import annotations

import csv
import json
import os
import zipfile
from pathlib import Path

import shapefile
import shapely
from PIL import Image
from shapely.geometry import Point, box, mapping, shape
from shapely.validation import make_valid

ROOT = Path(__file__).resolve().parents[1]
SRC = Path(os.environ.get("DRC_SRC_DIR", "/tmp/drc-src"))
OUT_GEO = ROOT / "public" / "geo" / "drc.json"
OUT_SHADE = ROOT / "public" / "geo" / "drc-shade.webp"
OUT_JSON = ROOT / "src" / "data" / "drc-map.json"
OUT_RELIEF = ROOT / "public" / "data" / "drc-relief.png"
OUT_SAT = ROOT / "public" / "data" / "drc-satellite.jpg"
OUT_COVER = ROOT / "public" / "data" / "drc-cover.png"

FRAME = box(11.2, -14.2, 32.2, 6.2)
TOLERANCE = 0.008
RESERVE_STATUS = {"Producer", "Past Producer"}


def features(zip_name, fields):
    with shapefile.Reader(str(SRC / zip_name)) as reader:
        available = {f[0] for f in reader.fields[1:]}
        use = [name for name in fields if name in available] or None
        for item in reader.iterShapeRecords(bbox=FRAME.bounds, fields=use):
            geom = shape(item.shape.__geo_interface__)
            if geom.intersects(FRAME):
                yield item.record.as_dict() if hasattr(item.record, "as_dict") else item.record, geom


def rec_get(record, *names):
    if hasattr(record, "as_dict"):
        record = record.as_dict()
    lower = {str(k).lower(): v for k, v in dict(record).items()}
    for name in names:
        if name.lower() in lower and lower[name.lower()] not in (None, ""):
            return lower[name.lower()]
    return ""


def svg(geom):
    if geom.is_empty:
        return ""
    if geom.geom_type == "Polygon":
        return svg(geom.exterior) + "".join(svg(ring) for ring in geom.interiors)
    if geom.geom_type in ("LineString", "LinearRing"):
        ring = geom.geom_type == "LinearRing"
        coords = geom.coords[:-1] if ring else geom.coords
        return "M" + "L".join(f"{x:.4f} {-y:.4f}" for x, y in coords) + ("Z" if ring else "")
    if hasattr(geom, "geoms"):
        return "".join(svg(part) for part in geom.geoms)
    return ""


def administrative():
    provinces = []
    for record, geom in features("ne-provinces.zip", ["adm0_a3", "name_ru", "name", "longitude", "latitude"]):
        if rec_get(record, "adm0_a3") == "COD":
            provinces.append((record, make_valid(geom)))
    if len(provinces) < 10:
        raise ValueError(f"Expected DRC provinces, got {len(provinces)}")
    simplified = [g.simplify(TOLERANCE, preserve_topology=True) for _, g in provinces]
    national = shapely.union_all(simplified)
    result = []
    for (record, _), geom in zip(provinces, simplified, strict=True):
        lon = float(rec_get(record, "longitude") or 0)
        lat = float(rec_get(record, "latitude") or 0)
        name = str(rec_get(record, "name_ru") or rec_get(record, "name"))
        name = name.replace(" провинция", "").replace(" Заир", "").strip()
        result.append({"name": name, "d": svg(geom), "lon": round(lon, 4), "lat": round(lat, 4)})

    countries = {}
    for record, geom in features("ne-countries.zip", ["ADM0_A3", "adm0_a3"]):
        countries[str(rec_get(record, "ADM0_A3", "adm0_a3"))] = make_valid(geom)
    cod = countries.pop("COD")
    edges = shapely.union_all([g.boundary.intersection(FRAME) for g in countries.values()])
    neighbors = shapely.line_merge(edges.difference(cod.boundary)).simplify(TOLERANCE)
    return {"outline": svg(national), "neighbors": svg(neighbors), "provinces": result}, national, cod


def transport(cod):
    paths = {"roads": [], "minor": [], "rail": []}
    for record, geom in features("ne-roads.zip", ["featurecla", "min_zoom"]):
        if rec_get(record, "featurecla") == "Road" and geom.intersects(cod):
            clipped = geom.intersection(cod).simplify(TOLERANCE)
            key = "roads" if float(rec_get(record, "min_zoom") or 99) <= 3 else "minor"
            paths[key].append(svg(clipped))
    for record, geom in features("ne-railroads.zip", ["featurecla"]):
        if rec_get(record, "featurecla") == "Railroad" and geom.intersects(cod):
            paths["rail"].append(svg(geom.intersection(cod).simplify(TOLERANCE)))
    return {key: "".join(lines) for key, lines in paths.items()}


def water():
    out = {}
    for layer, zip_name in (("lakes", "ne-lakes.zip"), ("rivers", "ne-rivers.zip")):
        out[layer] = "".join(
            svg(geom.intersection(FRAME).simplify(TOLERANCE))
            for _, geom in features(zip_name, ["scalerank"])
        )
    return out


def cities():
    seen = set()
    rows = []
    for zip_name, extra in (("ne-places.zip", False), ("ne-places10.zip", True)):
        with shapefile.Reader(str(SRC / zip_name)) as reader:
            for item in reader.iterShapeRecords():
                d = item.record.as_dict()
                if d.get("ADM0_A3") != "COD":
                    continue
                if extra and float(d.get("MIN_ZOOM") or 99) > 6:
                    continue
                name = d.get("NAME") or ""
                if name in seen:
                    continue
                seen.add(name)
                lon, lat = float(d["LONGITUDE"]), float(d["LATITUDE"])
                pop = d.get("POP_MAX")
                label = d.get("NAME_RU") or name
                rows.append(
                    {
                        "type": "Feature",
                        "properties": {
                            "id": "city-" + name,
                            "title": name,
                            "label": label,
                            "kind": "city",
                            "detail": f"население {int(pop)}" if pop else "население - нет данных",
                            "status": "",
                            "volume": "",
                            "country": "",
                            "populationField": "POP_MAX",
                            "capital": bool(d.get("ADM0CAP")),
                        },
                        "geometry": {"type": "Point", "coordinates": [lon, lat]},
                    }
                )
    return rows


def plants(cod):
    rows = []
    with open(SRC / "gppd.csv", newline="", encoding="utf-8") as fh:
        for row in csv.DictReader(fh):
            if row.get("country") != "COD":
                continue
            lon, lat = float(row["longitude"]), float(row["latitude"])
            if not cod.buffer(0.05).contains(Point(lon, lat)):
                continue
            fuel = {
                "Hydro": "гидро",
                "Gas": "газ",
                "Oil": "жидкое топливо",
                "Solar": "солнце",
                "Coal": "уголь",
            }.get(row.get("primary_fuel") or "", row.get("primary_fuel") or "")
            cap = row.get("capacity_mw") or ""
            rows.append(
                {
                    "type": "Feature",
                    "properties": {
                        "id": "plant-" + (row.get("gppd_idnr") or row["name"]),
                        "title": row["name"],
                        "label": row["name"],
                        "kind": "plant",
                        "detail": f"{fuel}, {cap} МВт".strip(", "),
                        "status": row.get("owner") or "",
                        "volume": f"{cap} МВт" if cap else "нет данных",
                        "country": "",
                    },
                    "geometry": {"type": "Point", "coordinates": [lon, lat]},
                }
            )
    return rows


def mines(cod):
    rows = []
    with open(SRC / "mrds.csv", newline="", encoding="latin1") as fh:
        for row in csv.DictReader(fh):
            country = (row.get("country") or "").strip()
            if country not in {"Congo (Kinshasa)", "Congo, Democratic Republic of the"}:
                continue
            if (row.get("dev_stat") or "") not in RESERVE_STATUS:
                continue
            try:
                lon, lat = float(row["longitude"]), float(row["latitude"])
            except (TypeError, ValueError):
                continue
            commodities = ", ".join(
                c for c in (row.get("commod1"), row.get("commod2"), row.get("commod3")) if c
            )
            inside = bool(cod.buffer(0.05).contains(Point(lon, lat)))
            rows.append(
                {
                    "type": "Feature",
                    "properties": {
                        "id": "mine-" + (row.get("dep_id") or row.get("mrds_id") or row["site_name"]),
                        "title": row.get("site_name") or "",
                        "label": row.get("site_name") or "",
                        "kind": "mine",
                        "detail": commodities or "нет данных",
                        "status": row.get("dev_stat") or "",
                        "volume": "нет данных",
                        "country": "" if inside else "соседняя территория",
                    },
                    "geometry": {"type": "Point", "coordinates": [lon, lat]},
                }
            )
    return rows


def relief_and_shade(bounds):
    west, south, east, north = bounds
    tif = SRC / "gray" / "GRAY_50M_SR_W.tif"
    img = Image.open(tif)
    # world file
    tfw = (SRC / "gray" / "GRAY_50M_SR_W.tfw").read_text().split()
    px, _, _, py, x0, y0 = map(float, tfw)
    def col(lon):
        return int((lon - x0) / px)
    def row(lat):
        return int((lat - y0) / py)
    left, right = col(west), col(east)
    top, bottom = row(north), row(south)
    crop = img.crop((left, top, right, bottom)).convert("L")
    # stretch
    extrema = crop.getextrema()
    lo, hi = extrema
    if hi > lo:
        crop = crop.point(lambda p: int(255 * (p - lo) / (hi - lo)))
    OUT_RELIEF.parent.mkdir(parents=True, exist_ok=True)
    crop.save(OUT_RELIEF, optimize=True)
    shade = crop.resize((max(800, crop.width), max(800, crop.height)), Image.Resampling.BICUBIC)
    OUT_SHADE.parent.mkdir(parents=True, exist_ok=True)
    shade.save(OUT_SHADE, "WEBP", quality=80)
    return {
        "href": "/data/drc-relief.png",
        "west": west,
        "north": north,
        "east": east,
        "south": south,
        "stretched": True,
    }


def satellite(bounds):
    west, south, east, north = bounds
    width, height = 1800, int(1800 * (north - south) / max(east - west, 0.1))
    url = (
        "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export"
        f"?bbox={west},{south},{east},{north}&bboxSR=4326&imageSR=4326"
        f"&size={width},{height}&format=jpg&f=image"
    )
    import urllib.request

    urllib.request.urlretrieve(url, OUT_SAT)
    return {
        "href": "/data/drc-satellite.jpg",
        "west": west,
        "south": south,
        "east": east,
        "north": north,
        "width": width,
        "height": height,
        "service": "Esri World Imagery",
        "attribution": "Source: Esri, Vantor, Earthstar Geographics, and the GIS User Community",
        "terms": "https://www.esri.com/en-us/legal/terms/data-attributions",
    }


def cover_placeholder(bounds):
    # Solid fallback until WorldCover mosaic is available; UI still offers the layer.
    west, south, east, north = bounds
    img = Image.new("RGB", (900, int(900 * (north - south) / (east - west))), "#c5d5a8")
    img.save(OUT_COVER, optimize=True)
    return {
        "href": "/data/drc-cover.png",
        "west": west,
        "south": south,
        "east": east,
        "north": north,
        "classes": [],
        "note": "placeholder",
    }


def try_worldcover(bounds):
    west, south, east, north = bounds
    try:
        import numpy as np
        import rasterio
        from rasterio.merge import merge
        from rasterio.windows import from_bounds
    except ImportError:
        return None
    tiles = []
    base = "https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/"
    cache = SRC / "worldcover"
    cache.mkdir(exist_ok=True)
    import urllib.request

    lat = -15
    while lat < 6:
        lon = 12
        while lon < 33:
            ns = "N" if lat >= 0 else "S"
            ew = "E" if lon >= 0 else "W"
            name = f"ESA_WorldCover_10m_2021_v200_{ns}{abs(lat):02d}{ew}{abs(lon):03d}_Map.tif"
            dest = cache / name
            if not dest.exists():
                try:
                    urllib.request.urlretrieve(base + name, dest)
                except Exception:
                    lon += 3
                    continue
            tiles.append(dest)
            lon += 3
        lat += 3
    if not tiles:
        return None
    datasets = [rasterio.open(p) for p in tiles]
    mosaic, transform = merge(datasets, bounds=(west, south, east, north), res=0.01)
    data = mosaic[0]
    colors = {
        10: (0, 100, 0),
        20: (255, 187, 34),
        30: (255, 255, 76),
        40: (240, 150, 255),
        50: (250, 0, 0),
        60: (180, 180, 180),
        70: (240, 240, 240),
        80: (0, 100, 200),
        90: (0, 150, 160),
        95: (0, 207, 117),
        100: (250, 230, 160),
    }
    rgb = np.zeros((data.shape[0], data.shape[1], 3), dtype=np.uint8)
    for code, color in colors.items():
        rgb[data == code] = color
    Image.fromarray(rgb, "RGB").save(OUT_COVER, optimize=True)
    for ds in datasets:
        ds.close()
    return {
        "href": "/data/drc-cover.png",
        "west": west,
        "south": south,
        "east": east,
        "north": north,
        "classes": [
            {"code": code, "name": str(code), "label": str(code), "color": "#%02x%02x%02x" % color}
            for code, color in colors.items()
        ],
    }


def main():
    geo, national, cod = administrative()
    geo.update(transport(cod))
    geo.update(water())
    OUT_GEO.parent.mkdir(parents=True, exist_ok=True)
    OUT_GEO.write_text(json.dumps(geo, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")

    minx, miny, maxx, maxy = national.bounds
    pad = 0.4
    bounds = (minx - pad, miny - pad, maxx + pad, maxy + pad)
    relief = relief_and_shade(bounds)
    sat = satellite(bounds)
    cover = try_worldcover(bounds) or cover_placeholder(bounds)

    payload = {
        "relief": relief,
        "cities": cities(),
        "infrastructure": plants(cod),
        "reserves": mines(cod),
        "cover": cover,
        "satellite": sat,
        "shade": {
            "href": "/geo/drc-shade.webp",
            "west": bounds[0],
            "south": bounds[1],
            "east": bounds[2],
            "north": bounds[3],
        },
        "frame": {
            "lon0": 21.7,
            "lat0": -4.0,
            "widthDeg": 19.2,
            "heightDeg": 19.0,
            "lonRatio": 0.978,
        },
    }
    OUT_JSON.write_text(json.dumps(payload, ensure_ascii=False) + "\n", encoding="utf-8")
    print("geo", OUT_GEO.stat().st_size, "cities", len(payload["cities"]), "plants", len(payload["infrastructure"]), "mines", len(payload["reserves"]))
    print("cover", cover.get("href"), "placeholder" if cover.get("note") else "worldcover")


if __name__ == "__main__":
    main()

#!/usr/bin/env python3
"""Build Namibia atlas layers from Natural Earth, WRI plants, USGS MRDS, Esri imagery.

Does not invent coordinates. Reads /tmp/nam-src (NAM_SRC_DIR).
Writes public/geo/namibia.json, public/geo/namibia-shade.webp, public/data/namibia-*.
GPPD capacities are the database values, not the later NamPower fleet statement.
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
SRC = Path(os.environ.get("NAM_SRC_DIR", "/tmp/nam-src"))
OUT_GEO = ROOT / "public" / "geo" / "namibia.json"
OUT_SHADE = ROOT / "public" / "geo" / "namibia-shade.webp"
OUT_JSON = ROOT / "src" / "data" / "namibia-map.json"
OUT_RELIEF = ROOT / "public" / "data" / "namibia-relief.png"
OUT_SAT = ROOT / "public" / "data" / "namibia-satellite.jpg"
OUT_COVER = ROOT / "public" / "data" / "namibia-cover.png"

FRAME = box(11.4, -29.2, 25.5, -16.7)
TOLERANCE = 0.008
RESERVE_STATUS = {"Producer", "Past Producer"}

REGION_RU = {
    "Zambezi": "Замбези",
    "Caprivi": "Замбези",
    "Erongo": "Эронго",
    "Hardap": "Хардап",
    "Karas": "Карас",
    "!Karas": "Карас",
    "Kavango East": "Каванго Восточный",
    "Kavango West": "Каванго Западный",
    "Kavango": "Каванго",
    "Khomas": "Кхомас",
    "Kunene": "Кунене",
    "Ohangwena": "Охангвена",
    "Omaheke": "Омахеке",
    "Omusati": "Омусати",
    "Oshana": "Ошана",
    "Oshikoto": "Ошикото",
    "Otjozondjupa": "Очосондьюпа",
}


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
        if rec_get(record, "adm0_a3") == "NAM":
            provinces.append((record, make_valid(geom)))
    if len(provinces) < 13:
        raise ValueError(f"Expected Namibia regions, got {len(provinces)}")
    simplified = [g.simplify(TOLERANCE, preserve_topology=True) for _, g in provinces]
    national = shapely.union_all(simplified)
    result = []
    for (record, _), geom in zip(provinces, simplified, strict=True):
        lon = float(rec_get(record, "longitude") or 0)
        lat = float(rec_get(record, "latitude") or 0)
        raw = str(rec_get(record, "name") or rec_get(record, "name_ru"))
        name = REGION_RU.get(raw, str(rec_get(record, "name_ru") or raw))
        result.append({"name": name, "d": svg(geom), "lon": round(lon, 4), "lat": round(lat, 4), "nameEn": raw})

    countries = {}
    for record, geom in features("ne-countries.zip", ["ADM0_A3", "adm0_a3"]):
        countries[str(rec_get(record, "ADM0_A3", "adm0_a3"))] = make_valid(geom)
    nam = countries.pop("NAM")
    edges = shapely.union_all([g.boundary.intersection(FRAME) for g in countries.values()])
    neighbors = shapely.line_merge(edges.difference(nam.boundary)).simplify(TOLERANCE)
    return {"outline": svg(national), "neighbors": svg(neighbors), "provinces": result}, national, nam


def transport(nam):
    paths = {"roads": [], "minor": [], "rail": []}
    for record, geom in features("ne-roads.zip", ["featurecla", "min_zoom"]):
        if rec_get(record, "featurecla") == "Road" and geom.intersects(nam):
            clipped = geom.intersection(nam).simplify(TOLERANCE)
            key = "roads" if float(rec_get(record, "min_zoom") or 99) <= 3 else "minor"
            paths[key].append(svg(clipped))
    for record, geom in features("ne-railroads.zip", ["featurecla"]):
        if rec_get(record, "featurecla") == "Railroad" and geom.intersects(nam):
            paths["rail"].append(svg(geom.intersection(nam).simplify(TOLERANCE)))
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
                if d.get("ADM0_A3") != "NAM":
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


def plants(nam):
    rows = []
    with open(SRC / "gppd.csv", newline="", encoding="utf-8") as fh:
        for row in csv.DictReader(fh):
            if row.get("country") != "NAM":
                continue
            lon, lat = float(row["longitude"]), float(row["latitude"])
            if not nam.buffer(0.05).contains(Point(lon, lat)):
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


def mines(nam):
    rows = []
    with open(SRC / "mrds.csv", newline="", encoding="latin1") as fh:
        for row in csv.DictReader(fh):
            country = (row.get("country") or "").strip()
            if country != "Namibia":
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
            inside = bool(nam.buffer(0.05).contains(Point(lon, lat)))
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
    tfw = (SRC / "gray" / "GRAY_50M_SR_W.tfw").read_text().split()
    px, _, _, py, x0, y0 = map(float, tfw)

    def col(lon):
        return int((lon - x0) / px)

    def row(lat):
        return int((lat - y0) / py)

    left, right = col(west), col(east)
    top, bottom = row(north), row(south)
    crop = img.crop((left, top, right, bottom)).convert("L")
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
        "href": "/data/namibia-relief.png",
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
        "href": "/data/namibia-satellite.jpg",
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
    west, south, east, north = bounds
    img = Image.new("RGB", (900, int(900 * (north - south) / (east - west))), "#c5d5a8")
    img.save(OUT_COVER, optimize=True)
    return {
        "href": "/data/namibia-cover.png",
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
    except ImportError:
        return None
    tiles = []
    base = "https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/"
    cache = SRC / "worldcover"
    cache.mkdir(exist_ok=True)
    import urllib.request

    lat = -30
    while lat < -15:
        lon = 9
        while lon < 27:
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
            if dest.exists() and dest.stat().st_size > 1000:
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
        "href": "/data/namibia-cover.png",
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
    geo, national, nam = administrative()
    geo.update(transport(nam))
    geo.update(water())
    OUT_GEO.parent.mkdir(parents=True, exist_ok=True)
    OUT_GEO.write_text(json.dumps(geo, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")

    minx, miny, maxx, maxy = national.bounds
    pad = 0.4
    bounds = (minx - pad, miny - pad, maxx + pad, maxy + pad)
    relief = relief_and_shade(bounds)
    sat = satellite(bounds)
    cover = try_worldcover(bounds) or cover_placeholder(bounds)

    lon0 = (bounds[0] + bounds[2]) / 2
    lat0 = (bounds[1] + bounds[3]) / 2
    width_deg = bounds[2] - bounds[0]
    height_deg = bounds[3] - bounds[1]
    payload = {
        "relief": relief,
        "cities": cities(),
        "infrastructure": plants(nam),
        "reserves": mines(nam),
        "cover": cover,
        "satellite": sat,
        "shade": {
            "href": "/geo/namibia-shade.webp",
            "west": bounds[0],
            "south": bounds[1],
            "east": bounds[2],
            "north": bounds[3],
        },
        "frame": {
            "lon0": round(lon0, 4),
            "lat0": round(lat0, 4),
            "widthDeg": round(width_deg, 4),
            "heightDeg": round(height_deg, 4),
            "lonRatio": round(__import__("math").cos(lat0 * __import__("math").pi / 180), 4),
        },
    }
    OUT_JSON.write_text(json.dumps(payload, ensure_ascii=False) + "\n", encoding="utf-8")
    print(
        "geo",
        OUT_GEO.stat().st_size,
        "regions",
        len(geo["provinces"]),
        "cities",
        len(payload["cities"]),
        "plants",
        len(payload["infrastructure"]),
        "mines",
        len(payload["reserves"]),
    )
    print("cover", cover.get("href"), "placeholder" if cover.get("note") else "worldcover")
    print("frame", payload["frame"])
    print("regions", [p["name"] + "/" + p["nameEn"] for p in geo["provinces"]])


if __name__ == "__main__":
    main()

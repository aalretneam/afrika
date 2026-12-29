#!/usr/bin/env python3
"""Build atlas vector layers for a dedicated country map.

Same method as scripts/build-drc-map.py and scripts/build-namibia-map.py.
Does not invent coordinates. Reads /tmp/africa-src (AFRICA_SRC_DIR).
Writes public/geo/{slug}.json and src/data/{slug}-map.json.

Usage:
  python3 scripts/build-country-map.py AGO
  python3 scripts/build-country-map.py TZA
  python3 scripts/build-country-map.py ZAF
  python3 scripts/build-country-map.py BWA
  python3 scripts/build-country-map.py MOZ
  python3 scripts/build-country-map.py ZWE
  python3 scripts/build-country-map.py MWI
  python3 scripts/build-country-map.py LSO
"""

from __future__ import annotations

import csv
import json
import math
import os
import sys
from pathlib import Path

import shapefile
import shapely
from PIL import Image
from shapely.geometry import Point, box, shape
from shapely.validation import make_valid

ROOT = Path(__file__).resolve().parents[1]
SRC = Path(os.environ.get("AFRICA_SRC_DIR", "/tmp/africa-src"))
TOLERANCE = 0.008
RESERVE_STATUS = {"Producer", "Past Producer"}

COUNTRIES = {
    "AGO": {
        "slug": "angola",
        "iso3": "AGO",
        "frame": box(11.4, -18.2, 24.2, -4.3),
        "min_regions": 18,
        "mrds_countries": {"Angola"},
        "region_ru": {
            "Cabinda": "Кабинда",
            "Cuando Cubango": "Квандо-Кубанго",
            "Moxico": "Мошико",
            "Namibe": "Намибе",
            "Cunene": "Кунене",
            "Zaire": "Заире",
            "Uíge": "Уиже",
            "Uige": "Уиже",
            "Lunda Norte": "Северная Лунда",
            "Malanje": "Маланже",
            "Lunda Sul": "Южная Лунда",
            "Cuanza Sul": "Южная Кванза",
            "Benguela": "Бенгела",
            "Bengo": "Бенго",
            "Luanda": "Луанда",
            "Bié": "Бие",
            "Bie": "Бие",
            "Cuanza Norte": "Северная Кванза",
            "Huíla": "Уила",
            "Huila": "Уила",
            "Huambo": "Уамбо",
        },
        "shade": {"west": 0.0, "south": -28.0, "east": 36.0, "north": 4.0},
        "worldcover": {"lat0": -21, "lat1": -3, "lon0": 9, "lon1": 27},
    },
    "TZA": {
        "slug": "tanzania",
        "iso3": "TZA",
        "frame": box(29.2, -11.9, 40.6, -0.9),
        "min_regions": 25,
        "mrds_countries": {"Tanzania"},
        "region_ru": {
            "Mbeya": "Мбея",
            "Njombe": "Нджомбе",
            "Ruvuma": "Рувума",
            "Kigoma": "Кигома",
            "Katavi": "Катави",
            "Rukwa": "Руква",
            "Kagera": "Кагера",
            "Mtwara": "Мтвара",
            "Mara": "Мара",
            "Arusha": "Аруша",
            "Kilimanjaro": "Килиманджаро",
            "Tanga": "Танга",
            "Lindi": "Линди",
            "Pwani": "Пвани",
            "Dar-Es-Salaam": "Дар-эс-Салам",
            "Dar es Salaam": "Дар-эс-Салам",
            "Zanzibar South and Central": "Занзибар Центрально-Южный",
            "Kaskazini-Unguja": "Занзибар Северный",
            "Zanzibar West": "Занзибар Западный",
            "Kusini-Pemba": "Пемба Южная",
            "Kaskazini-Pemba": "Пемба Северная",
            "Morogoro": "Морогоро",
            "Dodoma": "Додома",
            "Manyara": "Маньяра",
            "Singida": "Сингида",
            "Tabora": "Табора",
            "Iringa": "Иринга",
            "Mwanza": "Мванза",
            "Simiyu": "Симию",
            "Geita": "Гейта",
            "Shinyanga": "Шиньянга",
            "Songwe": "Сонгве",
        },
        "shade": {"west": 20.0, "south": -22.0, "east": 50.0, "north": 8.0},
        "worldcover": {"lat0": -15, "lat1": 0, "lon0": 27, "lon1": 42},
    },
    "ZAF": {
        "slug": "south-africa",
        "iso3": "ZAF",
        "frame": box(16.2, -35.1, 33.2, -21.9),
        "clip": box(16.2, -35.1, 33.2, -21.9),
        "min_regions": 9,
        "mrds_countries": {"South Africa"},
        "region_ru": {
            "Northern Cape": "Северный Кейп",
            "KwaZulu-Natal": "Квазулу-Натал",
            "Free State": "Фри-Стейт",
            "Eastern Cape": "Восточный Кейп",
            "Limpopo": "Лимпопо",
            "North West": "Северо-Запад",
            "Mpumalanga": "Мпумаланга",
            "Western Cape": "Западный Кейп",
            "Gauteng": "Гаутенг",
        },
        "shade": {"west": 6.0, "south": -44.0, "east": 44.0, "north": -12.0},
        "worldcover": {"lat0": -36, "lat1": -21, "lon0": 15, "lon1": 36},
    },
    "BWA": {
        "slug": "botswana",
        "iso3": "BWA",
        "frame": box(19.6, -27.2, 29.7, -17.4),
        "min_regions": 15,
        "mrds_countries": {"Botswana"},
        "region_ru": {
            "North-West": "Северо-Западный округ",
            "Central": "Центральный округ",
            "North-East": "Северо-Восточный округ",
            "Kgatleng": "Кгатленг",
            "South-East": "Юго-Восточный округ",
            "Southern": "Южный округ",
            "Kgalagadi": "Кгалагади",
            "Ghanzi": "Ганзи",
            "Kweneng": "Квененг",
            "Gaborone": "Габороне",
            "Jwaneng": "Джваненг",
            "Francistown": "Франсистаун",
            "Lobatse": "Лобаце",
            "Selebi-Phikwe": "Селеби-Пхикве",
            "Sowa": "Сова",
        },
        "shade": {"west": 10.0, "south": -36.0, "east": 40.0, "north": -8.0},
        "worldcover": {"lat0": -27, "lat1": -15, "lon0": 18, "lon1": 30},
    },
    "MOZ": {
        "slug": "mozambique",
        "iso3": "MOZ",
        "frame": box(29.8, -27.2, 41.2, -10.1),
        "min_regions": 11,
        "mrds_countries": {"Mozambique"},
        "prefer_name_ru": True,
        "region_ru": {
            "Провинция Мапуту": "Мапуту (провинция)",
            "Мапуту": "Мапуту (город)",
            "Кабу-Делгаду": "Кабу-Делгаду",
            "Ньяса": "Ньяса",
            "Тете": "Тете",
            "Маника": "Маника",
            "Газа": "Газа",
            "Замбезия": "Замбезия",
            "Иньямбане": "Иньямбане",
            "Софала": "Софала",
            "Нампула": "Нампула",
        },
        "shade": {"west": 20.0, "south": -36.0, "east": 50.0, "north": -2.0},
        "worldcover": {"lat0": -27, "lat1": -9, "lon0": 30, "lon1": 42},
    },
    "ZWE": {
        "slug": "zimbabwe",
        "iso3": "ZWE",
        "frame": box(24.8, -22.8, 33.5, -15.2),
        "min_regions": 10,
        "mrds_countries": {"Zimbabwe"},
        "region_ru": {
            "Matabeleland North": "Северный Матабелеленд",
            "Matabeleland South": "Южный Матабелеленд",
            "Masvingo": "Масвинго",
            "Mashonaland West": "Западный Машоналенд",
            "Mashonaland Central": "Центральный Машоналенд",
            "Mashonaland East": "Восточный Машоналенд",
            "Manicaland": "Маникаленд",
            "Midlands": "Мидлендс",
            "Harare": "Хараре",
            "Bulawayo": "Булавайо",
        },
        "shade": {"west": 16.0, "south": -32.0, "east": 42.0, "north": -8.0},
        "worldcover": {"lat0": -24, "lat1": -15, "lon0": 24, "lon1": 36},
    },
    "MWI": {
        "slug": "malawi",
        "iso3": "MWI",
        "frame": box(32.2, -17.6, 36.4, -8.9),
        "min_regions": 28,
        "mrds_countries": {"Malawi"},
        "region_ru": {
            "Chitipa": "Читипа",
            "Rumphi": "Румпи",
            "Nkhata Bay": "Нхата-Бей",
            "Likoma": "Ликома",
            "Mzimba": "Мзимба",
            "Kasungu": "Касунгу",
            "Mchinji": "Мчинджи",
            "Nkhotakota": "Нкотакота",
            "Salima": "Салима",
            "Mangochi": "Мангочи",
            "Machinga": "Мачинга",
            "Dedza": "Дедза",
            "Lilongwe": "Лилонгве",
            "Nsanje": "Нсанье",
            "Chikwawa": "Чиквава",
            "Mwanza": "Мванза",
            "Neno": "Нено",
            "Ntcheu": "Нтчеу",
            "Zomba": "Зомба",
            "Phalombe": "Пхаломбе",
            "Mulanje": "Муланже",
            "Thyolo": "Тиоло",
            "Dowa": "Дова",
            "Balaka": "Балака",
            "Chiradzulu": "Чирадзулу",
            "Blantyre": "Блантайр",
            "Ntchisi": "Нтчиси",
        },
        "shade": {"west": 24.0, "south": -26.0, "east": 44.0, "north": -2.0},
        "worldcover": {"lat0": -18, "lat1": -9, "lon0": 30, "lon1": 36},
    },
    "LSO": {
        "slug": "lesotho",
        "iso3": "LSO",
        "frame": box(26.6, -31.1, 29.9, -28.1),
        "min_regions": 10,
        "mrds_countries": {"Lesotho"},
        "region_ru": {
            "Mokhotlong": "Мокотлонг",
            "Butha-Buthe": "Бута-Буте",
            "Leribe": "Лерибе",
            "Qacha's Nek": "Цгачас-Нек",
            "Thaba-Tseka": "Таба-Цека",
            "Berea": "Берья",
            "Maseru": "Масеру",
            "Mafeteng": "Мафетенг",
            "Mohale's Hoek": "Мохалес-Хук",
            "Quthing": "Цгутинг",
        },
        "shade": {"west": 18.0, "south": -40.0, "east": 38.0, "north": -20.0},
        "worldcover": {"lat0": -33, "lat1": -27, "lon0": 27, "lon1": 30},
    },
}

COVER_COLORS = {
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
COVER_LABELS = {
    10: ("Tree cover", "Древесный покров"),
    20: ("Shrubland", "Кустарник"),
    30: ("Grassland", "Травяной покров"),
    40: ("Cropland", "Пашня"),
    50: ("Built-up", "Застройка"),
    60: ("Bare / sparse vegetation", "Голая почва"),
    70: ("Snow and ice", "Снег и лёд"),
    80: ("Permanent water", "Вода"),
    90: ("Herbaceous wetland", "Травяное болото"),
    95: ("Mangroves", "Мангры"),
    100: ("Moss and lichen", "Мох и лишайник"),
}


def features(zip_name, fields, frame):
    with shapefile.Reader(str(SRC / zip_name)) as reader:
        available = {f[0] for f in reader.fields[1:]}
        use = [name for name in fields if name in available] or None
        for item in reader.iterShapeRecords(bbox=frame.bounds, fields=use):
            geom = shape(item.shape.__geo_interface__)
            if geom.intersects(frame):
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


def administrative(cfg):
    frame = cfg["frame"]
    iso3 = cfg["iso3"]
    clip = cfg.get("clip")
    provinces = []
    for record, geom in features(
        "ne-provinces.zip", ["adm0_a3", "name_ru", "name", "longitude", "latitude"], frame
    ):
        if rec_get(record, "adm0_a3") == iso3:
            geom = make_valid(geom)
            if clip is not None:
                geom = make_valid(geom.intersection(clip))
            if geom.is_empty:
                continue
            provinces.append((record, geom))
    if len(provinces) < cfg["min_regions"]:
        raise ValueError(f"Expected {iso3} regions, got {len(provinces)}")
    simplified = [g.simplify(TOLERANCE, preserve_topology=True) for _, g in provinces]
    national = shapely.union_all(simplified)
    result = []
    for (record, _), geom in zip(provinces, simplified, strict=True):
        lon = float(rec_get(record, "longitude") or 0)
        lat = float(rec_get(record, "latitude") or 0)
        raw = str(rec_get(record, "name") or rec_get(record, "name_ru"))
        name_ru = str(rec_get(record, "name_ru") or raw)
        if cfg.get("prefer_name_ru"):
            name = cfg["region_ru"].get(name_ru, name_ru)
        else:
            name = cfg["region_ru"].get(raw, name_ru)
        if clip is not None:
            pt = geom.representative_point()
            lon, lat = pt.x, pt.y
        result.append({"name": name, "d": svg(geom), "lon": round(lon, 4), "lat": round(lat, 4), "nameEn": raw})

    countries = {}
    for record, geom in features("ne-countries.zip", ["ADM0_A3", "adm0_a3"], frame):
        geom = make_valid(geom)
        iso = str(rec_get(record, "ADM0_A3", "adm0_a3"))
        # Clip only the home country. Clipping neighbors to the mainland box
        # draws that box as neighbor borders across adjacent countries.
        if clip is not None and iso == iso3:
            geom = make_valid(geom.intersection(clip))
        if geom.is_empty:
            continue
        countries[iso] = geom
    home = countries.pop(iso3)
    edges = shapely.union_all([g.boundary.intersection(frame) for g in countries.values()])
    neighbors = shapely.line_merge(edges.difference(home.boundary)).simplify(TOLERANCE)
    return {"outline": svg(national), "neighbors": svg(neighbors), "provinces": result}, national, home


def transport(home, frame):
    paths = {"roads": [], "minor": [], "rail": []}
    for record, geom in features("ne-roads.zip", ["featurecla", "min_zoom"], frame):
        if rec_get(record, "featurecla") == "Road" and geom.intersects(home):
            clipped = geom.intersection(home).simplify(TOLERANCE)
            key = "roads" if float(rec_get(record, "min_zoom") or 99) <= 3 else "minor"
            paths[key].append(svg(clipped))
    for record, geom in features("ne-railroads.zip", ["featurecla"], frame):
        if rec_get(record, "featurecla") == "Railroad" and geom.intersects(home):
            paths["rail"].append(svg(geom.intersection(home).simplify(TOLERANCE)))
    return {key: "".join(lines) for key, lines in paths.items()}


def water(frame):
    out = {}
    for layer, zip_name in (("lakes", "ne-lakes.zip"), ("rivers", "ne-rivers.zip")):
        out[layer] = "".join(
            svg(geom.intersection(frame).simplify(TOLERANCE))
            for _, geom in features(zip_name, ["scalerank"], frame)
        )
    return out


def cities(iso3):
    seen = set()
    rows = []
    for zip_name, extra in (("ne-places.zip", False), ("ne-places10.zip", True)):
        with shapefile.Reader(str(SRC / zip_name)) as reader:
            for item in reader.iterShapeRecords():
                d = item.record.as_dict()
                if d.get("ADM0_A3") != iso3:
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


def plants(iso3, home):
    rows = []
    path = SRC / "gppd.csv"
    if not path.exists():
        return rows
    with open(path, newline="", encoding="utf-8") as fh:
        for row in csv.DictReader(fh):
            if row.get("country") != iso3:
                continue
            lon, lat = float(row["longitude"]), float(row["latitude"])
            if not home.buffer(0.05).contains(Point(lon, lat)):
                continue
            fuel = {
                "Hydro": "гидро",
                "Gas": "газ",
                "Oil": "жидкое топливо",
                "Solar": "солнце",
                "Coal": "уголь",
                "Wind": "ветер",
                "Biomass": "биомасса",
                "Geothermal": "геотермальная",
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


def mines(cfg, home):
    rows = []
    path = SRC / "mrds.csv"
    if not path.exists():
        print("mrds.csv missing; mining layer left empty")
        return rows
    with open(path, newline="", encoding="latin1") as fh:
        for row in csv.DictReader(fh):
            country = (row.get("country") or "").strip()
            if country not in cfg["mrds_countries"]:
                continue
            if (row.get("dev_stat") or "") not in RESERVE_STATUS:
                continue
            try:
                lon, lat = float(row["longitude"]), float(row["latitude"])
            except (TypeError, ValueError):
                continue
            commodities = ", ".join(
                c.strip()
                for field in (row.get("commod1"), row.get("commod2"), row.get("commod3"))
                for c in str(field or "").replace(";", ",").split(",")
                if c.strip()
            )
            inside = bool(home.buffer(0.05).contains(Point(lon, lat)))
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


def cover_placeholder(bounds, out_cover, slug):
    west, south, east, north = bounds
    img = Image.new("RGB", (900, int(900 * (north - south) / (east - west))), "#c5d5a8")
    out_cover.parent.mkdir(parents=True, exist_ok=True)
    img.save(out_cover, optimize=True)
    return {
        "href": f"/data/{slug}-cover.png",
        "west": west,
        "south": south,
        "east": east,
        "north": north,
        "classes": [],
        "note": "placeholder",
    }


def try_worldcover(bounds, cfg, out_cover):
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

    wc = cfg["worldcover"]
    lat = wc["lat0"]
    while lat < wc["lat1"]:
        lon = wc["lon0"]
        while lon < wc["lon1"]:
            ns = "N" if lat >= 0 else "S"
            ew = "E" if lon >= 0 else "W"
            name = f"ESA_WorldCover_10m_2021_v200_{ns}{abs(lat):02d}{ew}{abs(lon):03d}_Map.tif"
            dest = cache / name
            if not dest.exists():
                try:
                    print("worldcover", name)
                    urllib.request.urlretrieve(base + name, dest)
                except Exception as exc:
                    print("skip", name, exc)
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
    rgb = np.zeros((data.shape[0], data.shape[1], 3), dtype=np.uint8)
    for code, color in COVER_COLORS.items():
        rgb[data == code] = color
    out_cover.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(rgb, "RGB").save(out_cover, optimize=True)
    for ds in datasets:
        ds.close()
    slug = cfg["slug"]
    return {
        "href": f"/data/{slug}-cover.png",
        "west": west,
        "south": south,
        "east": east,
        "north": north,
        "classes": [
            {
                "code": code,
                "name": COVER_LABELS[code][0],
                "label": COVER_LABELS[code][1],
                "color": "#%02x%02x%02x" % color,
            }
            for code, color in COVER_COLORS.items()
        ],
    }


def main():
    if len(sys.argv) != 2 or sys.argv[1] not in COUNTRIES:
        raise SystemExit("usage: python3 scripts/build-country-map.py AGO|TZA|ZAF|BWA|MOZ|ZWE|MWI|LSO")
    cfg = COUNTRIES[sys.argv[1]]
    slug = cfg["slug"]
    out_geo = ROOT / "public" / "geo" / f"{slug}.json"
    out_json = ROOT / "src" / "data" / f"{slug}-map.json"
    out_cover = ROOT / "public" / "data" / f"{slug}-cover.png"

    geo, national, home = administrative(cfg)
    geo.update(transport(home, cfg["frame"]))
    geo.update(water(cfg["frame"]))
    out_geo.parent.mkdir(parents=True, exist_ok=True)
    out_geo.write_text(json.dumps(geo, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")

    minx, miny, maxx, maxy = national.bounds
    pad = 0.4
    bounds = (minx - pad, miny - pad, maxx + pad, maxy + pad)
    cover = try_worldcover(bounds, cfg, out_cover) or cover_placeholder(bounds, out_cover, slug)

    lon0 = (bounds[0] + bounds[2]) / 2
    lat0 = (bounds[1] + bounds[3]) / 2
    width_deg = bounds[2] - bounds[0]
    height_deg = bounds[3] - bounds[1]
    payload = {
        "relief": {
            "href": f"/data/{slug}-relief.png",
            "west": bounds[0],
            "north": bounds[3],
            "east": bounds[2],
            "south": bounds[1],
            "stretched": True,
        },
        "cities": cities(cfg["iso3"]),
        "infrastructure": plants(cfg["iso3"], home),
        "reserves": mines(cfg, home),
        "cover": cover,
        "satellite": {
            "href": f"/data/{slug}-satellite.jpg",
            "west": bounds[0],
            "south": bounds[1],
            "east": bounds[2],
            "north": bounds[3],
            "width": 0,
            "height": 0,
            "service": "Esri World Imagery",
            "attribution": "Source: Esri, Vantor, Earthstar Geographics, and the GIS User Community",
            "terms": "https://www.esri.com/en-us/legal/terms/data-attributions",
        },
        "shade": {
            "href": f"/geo/{slug}-shade.webp",
            **cfg["shade"],
        },
        "frame": {
            "lon0": round(lon0, 4),
            "lat0": round(lat0, 4),
            "widthDeg": round(width_deg, 4),
            "heightDeg": round(height_deg, 4),
            "lonRatio": round(math.cos(lat0 * math.pi / 180), 4),
        },
    }
    out_json.write_text(json.dumps(payload, ensure_ascii=False) + "\n", encoding="utf-8")
    print(
        "geo",
        out_geo.stat().st_size,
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

#!/usr/bin/env python3
"""Widen the Zambia map frame and attach published population and volumes.

Does not invent coordinates, names, population, or tonnage.

The frame is the Zambia outline (countries-110m id 894) buffered by
BUFFER_DEGREES in degree space. Roads, railroads, and MRDS points are
clipped to that buffer. Neighbor labels sit on the published outline
of each country that intersects the buffer.

Population is Natural Earth POP_MAX. Cities are every 1:50m place with
ADM0_A3 ZMB, plus 1:10m places with the same code and MIN_ZOOM <= 6.
A place is added only when that file contains it.

Volumes come from the MRDS record page (show-mrds.php), not from the
flat CSV. prod_size in the CSV is a code, not a tonnage. The page keeps
the latest Estimate year that has a resource amount, and the latest Year
that has Ore mined. Units are copied from the units element. If neither
row exists, the list says "нет данных".
"""

from __future__ import annotations

import csv
import importlib.util
import json
import os
import re
import subprocess
import time
import urllib.request
from html.parser import HTMLParser
from pathlib import Path

from shapely.geometry import Point, mapping, shape
from shapely.geometry.base import BaseGeometry
from shapely.validation import make_valid

ROOT = Path(__file__).resolve().parents[1]
SRC = Path(os.environ.get("ZAMBIA_SRC_DIR", "/tmp/zm-src"))
OUT_JSON = ROOT / "src" / "data" / "zambia-map.json"
TOPO = ROOT / "public" / "countries-110m.json"
BUFFER_DEGREES = 1.0
CITY_10M_MAX_ZOOM = 6.0
PAGE_URL = "https://mrdata.usgs.gov/mrds/show-mrds.php?dep_id={dep_id}"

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
    "Tin": "олово",
    "Graphite": "графит",
    "Gallium": "галлий",
    "Germanium": "германий",
    "Molybdenum": "молибден",
    "Palladium": "палладий",
    "Platinum": "платина",
    "Rhenium": "рений",
}

STATUS_RU = {"Producer": "действующий", "Past Producer": "бывший"}
RESERVE_STATUS = set(STATUS_RU)

# MRDS country string -> the Russian name already used for that neighbor.
# Zambia is omitted from the list line. An unlisted country keeps its CSV text.
COUNTRY_RU = {
    "Zambia": "",
    "Angola": "Ангола",
    "Botswana": "Ботсвана",
    "Congo (Kinshasa)": "ДР Конго",
    "Malawi": "Малави",
    "Mozambique": "Мозамбик",
    "Namibia": "Намибия",
    "Tanzania": "Танзания",
    "Zimbabwe": "Зимбабве",
}

VOLUME_FIELDS = {
    "Total resources",
    "Total endowment",
    "Demonstrated",
    "Indicated",
    "Inferred",
    "Measured",
    "Proven",
    "Proved",
    "Probable",
    "Possible",
    "Ore mined",
    "Cumulative production",
    "Reserves",
}

GRADE_UNIT = re.compile(r"%|percent|g/t|ppm|oz/t|opt", re.I)
NUMBER = re.compile(r"^\d{1,3}(?:,\d{3})+(?:\.\d+)?$|^\d+(?:\.\d+)?$")
WARN = re.compile(r"inflat|off by|magnitude|incorrect|unreliable|grossly|suspect", re.I)
FIELD_RANK = {
    "Total endowment": 0,
    "Total resources": 1,
    "Reserves": 2,
    "Ore mined": 3,
    "Cumulative production": 4,
    "Measured": 5,
    "Demonstrated": 6,
    "Indicated": 7,
    "Inferred": 8,
    "Proven": 9,
    "Proved": 10,
    "Probable": 11,
    "Possible": 12,
}


def load_module(name: str, path: Path):
    spec = importlib.util.spec_from_file_location(name, path)
    if spec is None or spec.loader is None:
        raise SystemExit(f"cannot load {path}")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def translate_commodities(*fields: str) -> str:
    tokens: list[str] = []
    seen: set[str] = set()
    unknown: list[str] = []
    for field in fields:
        for raw in field.split(","):
            token = raw.strip()
            if not token or token in seen:
                continue
            seen.add(token)
            if token not in COMMODITY_RU:
                unknown.append(token)
            tokens.append(COMMODITY_RU.get(token, token))
    return ", ".join(tokens), unknown


def population_text(value) -> str:
    if value is None or value == "":
        return "нет данных"
    number = float(value)
    if number < 0 or number != number:
        return "нет данных"
    if number.is_integer():
        return str(int(number))
    return str(number)


def collect_cities() -> list[dict]:
    import shapefile

    chosen: dict[str, dict] = {}
    places = json.loads((SRC / "ne_50m_populated_places.geojson").read_text())
    for item in places["features"]:
        props = item["properties"]
        if props.get("ADM0_A3") != "ZMB":
            continue
        name = str(props.get("NAME") or "").strip()
        name_ru = str(props.get("NAME_RU") or "").strip()
        if not name or not name_ru:
            raise SystemExit(f"50m place missing a published name: {name!r}")
        lon, lat = item["geometry"]["coordinates"]
        chosen[name] = {
            "name": name,
            "name_ru": name_ru,
            "lon": float(lon),
            "lat": float(lat),
            "pop": props.get("POP_MAX"),
            "source": "50m",
        }

    reader = shapefile.Reader(str(SRC / "ne_10m_populated_places" / "ne_10m_populated_places"))
    for record in reader.iterRecords():
        props = record.as_dict()
        if props.get("ADM0_A3") != "ZMB":
            continue
        name = str(props.get("NAME") or "").strip()
        name_ru = str(props.get("NAME_RU") or "").strip() or name
        zoom = props.get("MIN_ZOOM")
        if name not in chosen and (zoom is None or float(zoom) > CITY_10M_MAX_ZOOM):
            continue
        if not name or not name_ru:
            raise SystemExit(f"10m place missing a published name: {name!r}")
        lon = float(props["LONGITUDE"])
        lat = float(props["LATITUDE"])
        previous = chosen.get(name)
        if previous and previous["source"] == "50m":
            shift = abs(previous["lon"] - lon) + abs(previous["lat"] - lat)
            if shift > 0.2:
                print(f"city coordinate mismatch {name}: 50m kept, shift {shift:.4f}")
                previous["pop"] = props.get("POP_MAX")
                previous["source"] = "50m+10m pop"
                continue
        chosen[name] = {
            "name": name,
            "name_ru": name_ru,
            "lon": lon,
            "lat": lat,
            "pop": props.get("POP_MAX"),
            "source": "10m" if name not in chosen else "10m",
        }

    features = []
    missing = 0
    for item in sorted(chosen.values(), key=lambda row: row["name_ru"]):
        pop = population_text(item["pop"])
        if pop == "нет данных":
            missing += 1
        else:
            pop = f"население {pop}"
        features.append(
            {
                "type": "Feature",
                "properties": {
                    "id": f"city-{item['name']}",
                    "title": item["name"],
                    "label": item["name_ru"],
                    "kind": "city",
                    "detail": pop,
                    "status": "",
                    "volume": "",
                    "country": "",
                    "populationField": "POP_MAX",
                },
                "geometry": {"type": "Point", "coordinates": [item["lon"], item["lat"]]},
            }
        )
    print(f"cities {len(features)} without POP_MAX {missing}")
    for item in features:
        print(f" city {item['properties']['label']} {item['properties']['detail']}")
    return features


class MrdsPage(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self._in_h4 = False
        self._buf = ""
        self._section = ""
        self._in_th = False
        self._in_td = False
        self._in_units = False
        self._th = ""
        self._td = ""
        self._units = ""
        self._row: list[tuple[str, str, str]] = []
        self.rows: list[tuple[str, str, str, str]] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        attr = {key: value or "" for key, value in attrs}
        if tag == "h4":
            self._in_h4 = True
            self._buf = ""
        if tag == "th":
            self._in_th = True
            self._th = ""
        if tag == "td":
            self._in_td = True
            self._td = ""
            self._units = ""
        if tag == "span" and "units" in attr.get("class", ""):
            self._in_units = True
        if tag == "tr":
            self._row = []

    def handle_endtag(self, tag: str) -> None:
        if tag == "h4" and self._in_h4:
            self._section = " ".join(self._buf.split())
            self._in_h4 = False
        if tag == "span" and self._in_units:
            self._in_units = False
        if tag == "th" and self._in_th:
            self._row.append(("th", " ".join(self._th.split()), ""))
            self._in_th = False
        if tag == "td" and self._in_td:
            self._row.append(("td", " ".join(self._td.split()), " ".join(self._units.split())))
            self._in_td = False
        if tag == "tr" and len(self._row) == 2 and self._row[0][0] == "th" and self._row[1][0] == "td":
            self.rows.append((self._section, self._row[0][1], self._row[1][1], self._row[1][2]))
            self._row = []

    def handle_data(self, data: str) -> None:
        if self._in_h4:
            self._buf += data
        if self._in_th:
            self._th += data
        if self._in_td and not self._in_units:
            self._td += data
        if self._in_units:
            self._units += data


def is_amount(text: str, units: str) -> bool:
    if not units or GRADE_UNIT.search(units):
        return False
    return bool(NUMBER.fullmatch(text.replace(" ", "")))


def parse_volumes(html: str) -> tuple[str, set[str]]:
    parser = MrdsPage()
    parser.feed(html)
    skipped: set[str] = set()
    resources: list[dict] = []
    production: list[dict] = []
    current: dict | None = None
    mode = ""

    def flush() -> None:
        nonlocal current
        if not current:
            return
        if mode == "resource":
            resources.append(current)
        elif mode == "production":
            production.append(current)
        current = None

    for section, label, text, units in parser.rows:
        if section == "Reserves and resources":
            if mode != "resource":
                flush()
                mode = "resource"
            if label == "Type":
                flush()
                current = {"year": None, "fields": [], "remarks": "", "annual": False}
            if current is None:
                current = {"year": None, "fields": [], "remarks": "", "annual": False}
            if label == "Estimate year" and text.isdigit() and 1850 <= int(text) <= 2026:
                current["year"] = int(text)
            elif label == "Remarks" and text:
                current["remarks"] = text
            elif label in VOLUME_FIELDS and is_amount(text, units):
                current["fields"].append((label, text, units))
            elif is_amount(text, units):
                skipped.add(f"{section}:{label}:{units}")
        elif section == "Production statistics":
            if mode != "production":
                flush()
                mode = "production"
            if label == "Year":
                flush()
                year = int(text) if text.isdigit() and 1850 <= int(text) <= 2026 else None
                current = {"year": year, "fields": [], "remarks": "", "annual": False}
            if current is None:
                current = {"year": None, "fields": [], "remarks": "", "annual": False}
            if label == "Description" and "annually" in text.lower():
                current["annual"] = True
            elif label in VOLUME_FIELDS and is_amount(text, units):
                current["fields"].append((label, text, units))
            elif is_amount(text, units):
                skipped.add(f"{section}:{label}:{units}")
        else:
            if mode:
                flush()
                mode = ""
    flush()

    def collapse(records: list[dict]) -> tuple[list[tuple[str, str, str]], list[str]]:
        best: dict[tuple[str, str], tuple[str, int]] = {}
        remarks: list[str] = []
        for item in records:
            if item["remarks"] and WARN.search(item["remarks"]) and item["remarks"] not in remarks:
                remarks.append(item["remarks"][:180])
            for name, amount, units in item["fields"]:
                key = (amount, units)
                rank = FIELD_RANK.get(name, 50)
                current = best.get(key)
                if current is None or rank < current[1]:
                    best[key] = (name, rank)
        ordered = [(name, amount, units) for (amount, units), (name, _rank) in best.items()]
        return ordered, remarks

    parts: list[str] = []
    dated = [item for item in resources if item["fields"] and item["year"] is not None]
    pool = dated or [item for item in resources if item["fields"]]
    if pool:
        latest = max((item["year"] if item["year"] is not None else -1) for item in pool)
        chosen = [item for item in pool if (item["year"] if item["year"] is not None else -1) == latest]
        bits, remarks = collapse(chosen)
        rendered = [f"{amount} {units} ({name})" for name, amount, units in bits]
        text = "ресурсы"
        if latest >= 1850:
            text = f"{text} {latest}"
        text = f"{text}: {'; '.join(rendered)}"
        if remarks:
            text = f"{text} ({'; '.join(remarks)})"
        parts.append(text)

    produced = [item for item in production if item["fields"] and item["year"] is not None]
    if produced:
        latest = max(item["year"] for item in produced)
        chosen = [item for item in produced if item["year"] == latest]
        bits, _remarks = collapse(chosen)
        annual = any(item["annual"] for item in chosen)
        rendered = [f"{amount} {units} ({name})" for name, amount, units in bits]
        text = f"добыча {latest}: {'; '.join(rendered)}"
        if annual:
            text = f"{text} за год"
        parts.append(text)

    if not parts:
        return "нет данных", skipped
    return ", ".join(parts), skipped


def fetch_page(dep_id: str) -> str:
    folder = SRC / "mrds-pages"
    folder.mkdir(parents=True, exist_ok=True)
    path = folder / f"{dep_id}.html"
    if path.exists() and path.stat().st_size > 800:
        return path.read_text(encoding="utf-8", errors="replace")
    request = urllib.request.Request(
        PAGE_URL.format(dep_id=dep_id),
        headers={"User-Agent": "Mozilla/5.0 (compatible; afrika-map/1.0)"},
    )
    with urllib.request.urlopen(request, timeout=45) as response:
        payload = response.read()
    path.write_bytes(payload)
    time.sleep(0.15)
    return payload.decode("utf-8", errors="replace")


def collect_reserves(region: BaseGeometry) -> tuple[list[dict], int]:
    rows = []
    with (SRC / "mrds.csv").open(newline="", encoding="utf-8", errors="replace") as handle:
        for row in csv.DictReader(handle):
            status = (row.get("dev_stat") or "").strip()
            if status not in RESERVE_STATUS:
                continue
            lat_token = (row.get("latitude") or "").strip()
            lon_token = (row.get("longitude") or "").strip()
            if not lat_token or not lon_token:
                continue
            lon = float(lon_token)
            lat = float(lat_token)
            if not region.intersects(Point(lon, lat)):
                continue
            dep_id = (row.get("dep_id") or "").strip()
            if not dep_id:
                continue
            rows.append(row)

    features = []
    missing = 0
    unknown_commodities: set[str] = set()
    skipped_fields: set[str] = set()
    for row in rows:
        dep_id = (row.get("dep_id") or "").strip()
        status = (row.get("dev_stat") or "").strip()
        country = (row.get("country") or "").strip()
        if country not in COUNTRY_RU:
            print(f"unlisted MRDS country, kept as published: {country}")
            country_ru = country
        else:
            country_ru = COUNTRY_RU[country]
        detail, unknown = translate_commodities(
            row.get("commod1") or "",
            row.get("commod2") or "",
            row.get("commod3") or "",
        )
        unknown_commodities.update(unknown)
        try:
            html = fetch_page(dep_id)
        except Exception as error:
            print(f"MRDS page failed {dep_id}: {error}")
            html = ""
        if html and dep_id not in html:
            print(f"MRDS page does not mention {dep_id}")
            volume = "нет данных"
        elif html:
            volume, skipped = parse_volumes(html)
            skipped_fields.update(skipped)
        else:
            volume = "нет данных"
        if volume == "нет данных":
            missing += 1
        name = (row.get("site_name") or "").strip() or dep_id
        features.append(
            {
                "type": "Feature",
                "properties": {
                    "id": f"mrds-{dep_id}",
                    "title": name,
                    "label": name,
                    "kind": "reserve",
                    "detail": detail,
                    "status": STATUS_RU[status],
                    "volume": volume,
                    "country": country_ru,
                },
                "geometry": {
                    "type": "Point",
                    "coordinates": [float(row["longitude"]), float(row["latitude"])],
                },
            }
        )
    features.sort(key=lambda item: (item["properties"]["country"], item["properties"]["label"], item["properties"]["id"]))
    print(f"reserves {len(features)} without a volume row {missing}")
    if unknown_commodities:
        print("commodity tokens left in English:", ", ".join(sorted(unknown_commodities)))
    if skipped_fields:
        print("numeric fields not used:", ", ".join(sorted(skipped_fields)))
    return features, missing


def neighbor_labels(country: BaseGeometry, buf: BaseGeometry) -> list[dict]:
    dest = Path("/tmp/zm-countries.json")
    script = """
import { readFileSync, writeFileSync } from 'node:fs'
import { feature } from 'topojson-client'
const raw = JSON.parse(readFileSync(process.env.ZAMBIA_TOPO, 'utf8'))
const collection = feature(raw, raw.objects.countries)
const features = collection.features.map((item) => ({
  id: String(item.id),
  geometry: item.geometry,
}))
writeFileSync(process.env.ZAMBIA_OUTLINE, JSON.stringify(features))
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
    labels = []
    for item in json.loads(dest.read_text()):
        if item["id"] == "894":
            continue
        geom = shape(item["geometry"])
        if not geom.is_valid:
            geom = make_valid(geom)
        if not geom.intersects(buf):
            continue
        # A broken world polygon can overlap Zambia itself (Fiji, id 242, in this
        # 110m file). Real neighbors share the border and do not cover the country.
        if geom.intersection(country).area > 0.05:
            print(f"skip country {item['id']}: overlaps the Zambia outline")
            continue
        part = geom.intersection(buf)
        if part.is_empty:
            continue
        point = part.representative_point()
        labels.append({"id": item["id"], "lon": round(point.x, 5), "lat": round(point.y, 5)})
    labels.sort(key=lambda item: item["id"])
    print("neighbors", ", ".join(item["id"] for item in labels))
    return labels


def main() -> None:
    base = load_module("zambia_map", ROOT / "scripts" / "build-zambia-map.py")
    country = shape(base.load_outline())
    if not country.is_valid:
        country = country.make_valid()
    region = country.buffer(BUFFER_DEGREES)
    if not region.is_valid:
        region = region.make_valid()
    frame = region.simplify(0.04, preserve_topology=True)
    print(f"buffer bounds {tuple(round(v, 4) for v in region.bounds)}")

    data = json.loads(OUT_JSON.read_text())
    data["bufferDegrees"] = BUFFER_DEGREES
    data["frame"] = mapping(frame)
    data["neighbors"] = neighbor_labels(country, region)
    data["corridors"] = base.collect_corridors(region)
    data["cities"] = collect_cities()
    reserves, _missing = collect_reserves(region)
    data["reserves"] = reserves

    plants_missing = 0
    for item in data["infrastructure"]:
        detail = item["properties"].get("detail") or ""
        if "МВт" not in detail:
            plants_missing += 1
            print(f"plant without capacity: {item['properties'].get('label')}")
    print(f"plants {len(data['infrastructure'])} without capacity_mw {plants_missing}")

    roads = sum(1 for item in data["corridors"] if item["properties"]["title"].startswith("Road"))
    rails = len(data["corridors"]) - roads
    print(f"corridors roads {roads} rails {rails}")

    OUT_JSON.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n")
    print(f"wrote {OUT_JSON}")


if __name__ == "__main__":
    main()

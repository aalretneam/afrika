#!/usr/bin/env python3
"""Fetch Esri World Imagery for a country map frame.

Same density as Zambia and DRC: two samples per 0.01 degree.
Usage: python3 scripts/build-country-satellite.py namibia|angola|tanzania|south-africa|botswana|mozambique|zimbabwe|malawi|lesotho
"""

from __future__ import annotations

import json
import math
import sys
import urllib.request
from io import BytesIO
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
EXPORT = (
    "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export"
    "?bbox={west},{south},{east},{north}&bboxSR=4326&imageSR=4326"
    "&size={width},{height}&format=jpg&f=image"
)
SCALE = 2
QUALITY = 85
MAX_SIDE = 4096


def fetch(west: float, south: float, east: float, north: float, width: int, height: int) -> Image.Image:
    url = EXPORT.format(west=west, south=south, east=east, north=north, width=width, height=height)
    print(f"export {width}x{height} bbox {west},{south},{east},{north}")
    request = urllib.request.Request(url, headers={"User-Agent": "afrika-country-map/1.0"})
    with urllib.request.urlopen(request, timeout=180) as response:
        payload = response.read()
        content_type = response.headers.get("Content-Type", "")
    if "image" not in content_type:
        raise SystemExit(f"World Imagery export returned {content_type!r}, not an image")
    image = Image.open(BytesIO(payload)).convert("RGB")
    if image.size != (width, height):
        raise SystemExit(f"expected {width}x{height}, got {image.size}")
    return image


def mosaic(west: float, south: float, east: float, north: float, width: int, height: int) -> Image.Image:
    if width <= MAX_SIDE and height <= MAX_SIDE:
        return fetch(west, south, east, north, width, height)
    cols = math.ceil(width / MAX_SIDE)
    rows = math.ceil(height / MAX_SIDE)
    canvas = Image.new("RGB", (width, height))
    for row in range(rows):
        for col in range(cols):
            x0 = col * MAX_SIDE
            y0 = row * MAX_SIDE
            x1 = min(width, x0 + MAX_SIDE)
            y1 = min(height, y0 + MAX_SIDE)
            tile_w, tile_h = x1 - x0, y1 - y0
            tile_west = west + (east - west) * x0 / width
            tile_east = west + (east - west) * x1 / width
            tile_north = north - (north - south) * y0 / height
            tile_south = north - (north - south) * y1 / height
            tile = fetch(tile_west, tile_south, tile_east, tile_north, tile_w, tile_h)
            canvas.paste(tile, (x0, y0))
    return canvas


def main() -> None:
    if len(sys.argv) != 2:
        raise SystemExit("usage: python3 scripts/build-country-satellite.py <slug>")
    slug = sys.argv[1]
    out_json = ROOT / "src" / "data" / f"{slug}-map.json"
    out_jpg = ROOT / "public" / "data" / f"{slug}-satellite.jpg"
    data = json.loads(out_json.read_text())
    cover = data["cover"]
    west = float(cover["west"])
    south = float(cover["south"])
    east = float(cover["east"])
    north = float(cover["north"])
    width = int(round((east - west) / 0.01)) * SCALE
    height = int(round((north - south) / 0.01)) * SCALE
    image = mosaic(west, south, east, north, width, height)
    out_jpg.parent.mkdir(parents=True, exist_ok=True)
    image.save(out_jpg, quality=QUALITY, optimize=True)
    data["satellite"] = {
        "href": f"/data/{slug}-satellite.jpg",
        "west": west,
        "south": south,
        "east": east,
        "north": north,
        "width": width,
        "height": height,
        "service": "Esri World Imagery",
        "attribution": (
            "Source: Esri, Vantor, Earthstar Geographics, and the GIS User Community"
        ),
        "terms": "https://www.esri.com/en-us/legal/terms/data-attributions",
    }
    out_json.write_text(json.dumps(data, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"wrote {out_jpg} ({out_jpg.stat().st_size} bytes)")
    print(f"wrote {out_json}")


if __name__ == "__main__":
    main()

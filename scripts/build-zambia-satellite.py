#!/usr/bin/env python3
"""Fetch Esri World Imagery for the Zambia map buffer.

Uses the ArcGIS REST export of World Imagery with the same geographic
bounds as the published WorldCover frame in src/data/zambia-map.json.
Does not invent coordinates. Writes public/data/zambia-satellite.jpg
and updates the satellite entry in the JSON.

Service copyright text (from the MapServer):
  Source: Esri, Vantor, Earthstar Geographics, and the GIS User Community
Terms: ArcGIS Online / Esri basemap services, attribution required.
  https://www.esri.com/en-us/legal/terms/full-master-agreement
  https://www.esri.com/en-us/legal/terms/data-attributions
"""

from __future__ import annotations

import json
import urllib.request
from io import BytesIO
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
OUT_JSON = ROOT / "src" / "data" / "zambia-map.json"
OUT_JPG = ROOT / "public" / "data" / "zambia-satellite.jpg"

EXPORT = (
    "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export"
    "?bbox={west},{south},{east},{north}&bboxSR=4326&imageSR=4326"
    "&size={width},{height}&format=jpg&f=image"
)

# About two pixels per 0.01 degree cover cell, so zoom to 4x stays readable.
SCALE = 2
QUALITY = 85


def main() -> None:
    data = json.loads(OUT_JSON.read_text())
    cover = data["cover"]
    west = float(cover["west"])
    south = float(cover["south"])
    east = float(cover["east"])
    north = float(cover["north"])
    width = int(round((east - west) / 0.01)) * SCALE
    height = int(round((north - south) / 0.01)) * SCALE
    url = EXPORT.format(
        west=west,
        south=south,
        east=east,
        north=north,
        width=width,
        height=height,
    )
    print(f"export {width}x{height} bbox {west},{south},{east},{north}")
    request = urllib.request.Request(url, headers={"User-Agent": "afrika-zambia-map/1.0"})
    with urllib.request.urlopen(request, timeout=180) as response:
        payload = response.read()
        content_type = response.headers.get("Content-Type", "")
    if "image" not in content_type:
        raise SystemExit(f"World Imagery export returned {content_type!r}, not an image")
    image = Image.open(BytesIO(payload)).convert("RGB")
    if image.size != (width, height):
        raise SystemExit(f"expected {width}x{height}, got {image.size}")
    OUT_JPG.parent.mkdir(parents=True, exist_ok=True)
    image.save(OUT_JPG, quality=QUALITY, optimize=True)
    data["satellite"] = {
        "href": "/data/zambia-satellite.jpg",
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
    OUT_JSON.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n")
    print(f"wrote {OUT_JPG} ({OUT_JPG.stat().st_size} bytes)")
    print(f"wrote {OUT_JSON}")


if __name__ == "__main__":
    main()

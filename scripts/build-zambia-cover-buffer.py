#!/usr/bin/env python3
"""Paint ESA WorldCover across the Zambia map buffer, not only the outline.

Uses the same Map.tif tiles and the colormap stored in those files.
The mask is the published outline buffered by bufferDegrees from
src/data/zambia-map.json. Pixels outside that buffer stay transparent.
No class is added by hand.
"""

from __future__ import annotations

import importlib.util
import json
from pathlib import Path

from shapely.geometry import shape
from shapely.validation import make_valid

ROOT = Path(__file__).resolve().parents[1]


def load_module(name: str, path: Path):
    spec = importlib.util.spec_from_file_location(name, path)
    if spec is None or spec.loader is None:
        raise SystemExit(f"cannot load {path}")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def main() -> None:
    cover = load_module("zambia_cover", ROOT / "scripts" / "build-zambia-cover.py")
    data = json.loads(cover.OUT_JSON.read_text())
    degrees = float(data["bufferDegrees"])
    country = shape(cover.load_outline())
    if not country.is_valid:
        country = make_valid(country)
    region = country.buffer(degrees)
    if not region.is_valid:
        region = make_valid(region)
    print(f"cover buffer {degrees} bounds {tuple(round(v, 4) for v in region.bounds)}")
    data["cover"] = cover.build_cover(region)
    cover.OUT_JSON.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n")
    print(f"wrote {cover.OUT_JSON}")


if __name__ == "__main__":
    main()

#!/usr/bin/env python3
"""Build the Zambia atlas SVG paths from Natural Earth 1:10m (public domain).

Run from the repository root with Python 3.12 and GEOS >= 3.12:

    python3 -m pip install pyshp==3.2.0 shapely==2.2.0
    c=https://naturalearth.s3.amazonaws.com/10m_cultural
    p=https://naturalearth.s3.amazonaws.com/10m_physical
    curl -fL "$c/ne_10m_admin_0_countries.zip" -o /tmp/zmb-ne-countries.zip
    curl -fL "$c/ne_10m_admin_1_states_provinces.zip" -o /tmp/zmb-ne-provinces.zip
    curl -fL "$c/ne_10m_roads.zip" -o /tmp/zmb-ne-roads.zip
    curl -fL "$c/ne_10m_railroads.zip" -o /tmp/zmb-ne-railroads.zip
    curl -fL "$p/ne_10m_lakes.zip" -o /tmp/zmb-ne-lakes.zip
    curl -fL "$p/ne_10m_rivers_lake_centerlines.zip" -o /tmp/zmb-ne-rivers.zip
    python3 scripts/build-zambia-boundaries.py

Source editions: Admin 0 and Admin 1 v5.1.1, lakes, rivers and roads v5.0.0,
railroads v4.1.0.
Coordinates are longitude and *negative* latitude in paths only. Label anchors
retain their original geographical latitude. These are cartographic outlines.
"""

import json
import os
from pathlib import Path

import shapefile
import shapely
from shapely.geometry import Point, box, shape

SRC = Path(os.environ.get("ZAMBIA_SRC_DIR", "/tmp"))
OUT = Path(__file__).resolve().parents[1] / "public" / "geo" / "zambia.json"
FRAME = box(16, -22, 40, -4)
TOLERANCE = 0.005


def features(layer, fields):
    with shapefile.Reader(str(SRC / f"zmb-ne-{layer}.zip")) as reader:
        for item in reader.iterShapeRecords(bbox=FRAME.bounds, fields=fields):
            geom = shape(item.shape.__geo_interface__)
            if geom.intersects(FRAME):
                yield item.record, geom


def svg(geom):
    """Keep polygon rings closed, but leave clipped line segments open."""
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
    return ""  # An intersection that only touches the frame at a point.


def administrative():
    fields = ["adm0_a3", "name_ru", "longitude", "latitude"]
    provinces = [
        (record, geom) for record, geom in features("provinces", fields)
        if record.adm0_a3 == "ZMB"
    ]
    boundaries = [geom for _, geom in provinces]
    if len(provinces) != 10 or not shapely.coverage_is_valid(boundaries):
        raise ValueError("Check Zambia's provincial coverage before rebuilding")

    # Simplify each shared border once. Dissolving these same polygons keeps
    # the clip mask exactly aligned with the provinces even at high zoom.
    simplified = shapely.coverage_simplify(boundaries, TOLERANCE)
    national = shapely.union_all(simplified)
    result = []
    for (record, _), geom in zip(provinces, simplified, strict=True):
        lon, lat = round(record.longitude, 4), round(record.latitude, 4)
        if not geom.contains(Point(lon, lat)):
            raise ValueError(f"Check province label anchor: {record.name_ru}")
        name = record.name_ru.removesuffix(" провинция").removesuffix(" Замбия")
        result.append({"name": name, "d": svg(geom), "lon": lon, "lat": lat})

    # Use Admin 0 to remove shared Zambian edges before simplifying the other
    # borders. Intersect *lines* with the frame so it has no artificial rim.
    countries = {r.ADM0_A3: g for r, g in features("countries", ["ADM0_A3"])}
    zambia = countries.pop("ZMB")
    if national.hausdorff_distance(zambia) > TOLERANCE:
        raise ValueError("Inconsistent national and provincial boundaries")
    edges = shapely.union_all([g.boundary.intersection(FRAME) for g in countries.values()])
    neighbors = shapely.line_merge(edges.difference(zambia.boundary)).simplify(TOLERANCE)
    return {"outline": svg(national), "neighbors": svg(neighbors), "provinces": result}, zambia


def transport(zambia):
    # Natural Earth min_zoom is a display priority, not a road classification.
    # All Zambian rail records in v4.1.0 say Railroad; there is no separate
    # operating status. Do not infer current service from a line on this map.
    paths = {"roads": [], "minor": [], "rail": []}
    for record, geom in features("roads", ["featurecla", "min_zoom"]):
        if record.featurecla == "Road" and geom.intersects(zambia):
            key = "roads" if record.min_zoom <= 3 else "minor"
            paths[key].append(svg(geom.intersection(zambia).simplify(TOLERANCE)))
    for record, geom in features("railroads", ["featurecla"]):
        if record.featurecla == "Railroad" and geom.intersects(zambia):
            paths["rail"].append(svg(geom.intersection(zambia).simplify(TOLERANCE)))
    return {key: "".join(lines) for key, lines in paths.items()}


def main():
    data, zambia = administrative()
    data.update(transport(zambia))
    for layer in ("lakes", "rivers"):
        data[layer] = "".join(
            svg(geom.intersection(FRAME).simplify(TOLERANCE))
            for _, geom in features(layer, ["scalerank"])
        )
    OUT.parent.mkdir(exist_ok=True, parents=True)
    OUT.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"{OUT.name}: {OUT.stat().st_size:,} bytes")


if __name__ == "__main__":
    main()

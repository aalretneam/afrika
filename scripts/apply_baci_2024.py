#!/usr/bin/env python3
"""Архив партнёров 2022 и основной срез импорта/экспорта на BACI V202601, 2024.

Доли считаются из ответа API (сумма партнёров без World). Числа не дописываются,
если за 2024 год ответа нет.
"""
from __future__ import annotations

import json
import time
import urllib.parse
import urllib.request
from pathlib import Path

from enrich_trade_agro_logistics import PARTNER_RU, fmt_usd
from partner_iso import iso3_for

ROOT = Path(__file__).resolve().parents[1]
COUNTRIES = ROOT / "src/data/countries.json"
ARCHIVE = ROOT / "src/data/trade-partners-2022.json"
CACHE = ROOT / "scripts/baci_v202601_2024.json"

CUBE = "trade_i_baci_a_22"
YEAR = 2024
PUBLICATION = "BACI V202601"
NOTE = "BACI V202601, 2024. Доли от суммы партнёров в срезе (без World)."
UA = {"User-Agent": "afrika-map/1.0", "Accept": "application/json"}


def query_url(iso: str, direction: str) -> str:
    eid = f"af{iso.lower()}"
    if direction == "export":
        params = {
            "cube": CUBE,
            "drilldowns": "Importer Country,Year",
            "measures": "Trade Value",
            "include": f"Exporter Country:{eid};Year:{YEAR}",
            "limit": "500,0",
        }
    else:
        params = {
            "cube": CUBE,
            "drilldowns": "Exporter Country,Year",
            "measures": "Trade Value",
            "include": f"Importer Country:{eid};Year:{YEAR}",
            "limit": "500,0",
        }
    return "https://api-v2.oec.world/tesseract/data.jsonrecords?" + urllib.parse.urlencode(params)


def http_json(url: str) -> dict:
    last = None
    for i in range(4):
        try:
            req = urllib.request.Request(url, headers=UA)
            with urllib.request.urlopen(req, timeout=90) as resp:
                return json.load(resp)
        except Exception as exc:  # noqa: BLE001
            last = exc
            time.sleep(1.2 * (i + 1))
    raise RuntimeError(f"{url}: {last}")


def top5(rows: list[dict], name_key: str) -> list[dict]:
    cleaned = []
    for row in rows:
        name = row.get(name_key) or ""
        if not row.get("Trade Value"):
            continue
        if name in {"World", "Unspecified"} or str(row.get(f"{name_key} ID", "")).startswith("xx"):
            continue
        if int(row.get("Year") or 0) != YEAR:
            continue
        cleaned.append(row)
    cleaned.sort(key=lambda row: -float(row["Trade Value"]))
    total = sum(float(row["Trade Value"]) for row in cleaned) or 1.0
    out = []
    for row in cleaned[:5]:
        value = float(row["Trade Value"])
        name = row[name_key]
        item = {
            "name": PARTNER_RU.get(name, name),
            "nameEn": name,
            "pct": round(100.0 * value / total, 1),
            "valueUsd": fmt_usd(value),
        }
        iso = iso3_for(name)
        if iso:
            item["iso3"] = iso
        out.append(item)
    return out


def snapshot_archive(countries: list[dict]) -> dict:
    slots = []
    for country in countries:
        for row in country.get("trade") or []:
            for rank, share in enumerate(row.get("partnerShares") or [], start=1):
                slots.append(
                    {
                        "territory": country["iso3"],
                        "direction": row.get("role"),
                        "rank": rank,
                        "name": share.get("name"),
                        "iso3": share.get("iso3"),
                        "pct": share.get("pct"),
                        "valueUsd": share.get("valueUsd"),
                        "year": row.get("asOf") or row.get("year"),
                    }
                )
    return {
        "year": 2022,
        "publication": "BACI HS92 via OEC",
        "note": "Архив партнёров 2022 года. Основной срез карточек — отдельный год BACI V202601.",
        "slots": slots,
    }


def fetch_all(isos: list[str]) -> dict:
    cache = {"year": YEAR, "cube": CUBE, "publication": PUBLICATION, "countries": {}}
    if CACHE.exists():
        cache = json.loads(CACHE.read_text())
    for iso in isos:
        have = cache["countries"].get(iso) or {}
        if have.get("export") and have.get("import") and have.get("exportUrl") and have.get("importUrl"):
            continue
        print(f"BACI {iso}")
        export_url = query_url(iso, "export")
        import_url = query_url(iso, "import")
        try:
            exported = http_json(export_url)
            time.sleep(0.12)
            imported = http_json(import_url)
        except Exception as exc:  # noqa: BLE001
            print(f"  miss {iso}: {exc}")
            cache["countries"][iso] = {"export": [], "import": [], "error": str(exc)}
            CACHE.write_text(json.dumps(cache, ensure_ascii=False))
            continue
        ann = exported.get("annotations") or {}
        cache["countries"][iso] = {
            "export": top5(exported.get("data") or [], "Importer Country"),
            "import": top5(imported.get("data") or [], "Exporter Country"),
            "exportPartners": (exported.get("page") or {}).get("total"),
            "importPartners": (imported.get("page") or {}).get("total"),
            "exportUrl": export_url,
            "importUrl": import_url,
            "dataset": ann.get("dataset_name"),
            "source": ann.get("source_name"),
        }
        CACHE.write_text(json.dumps(cache, ensure_ascii=False))
        time.sleep(0.12)
    return cache


def apply_trade(country: dict, fetched: dict) -> None:
    iso = country["iso3"]
    pack = (fetched.get("countries") or {}).get(iso) or {}
    rows = list(country.get("trade") or [])
    for role, url_key in (("export", "exportUrl"), ("import", "importUrl")):
        shares = pack.get(role) or []
        url = pack.get(url_key)
        idx = next((i for i, row in enumerate(rows) if row.get("role") == role), None)
        current = rows[idx] if idx is not None else {"role": role}
        if shares and url:
            current["role"] = role
            current["year"] = str(YEAR)
            current["asOf"] = str(YEAR)
            current["partners"] = "; ".join(f"{item['name']} {item['pct']}%" for item in shares)
            current["note"] = NOTE
            current["sourceUrl"] = url
            current["partnerShares"] = [
                {k: item[k] for k in ("name", "iso3", "pct", "valueUsd") if k in item}
                for item in shares
            ]
        else:
            current["year"] = str(YEAR)
            current["asOf"] = str(YEAR)
            current["partnerShares"] = []
            current["partners"] = "нет ряда BACI V202601 за 2024 год"
            current["note"] = "BACI V202601: за 2024 год опубликованного ряда нет. Архив 2022 сохранён отдельно."
            current.pop("sourceUrl", None)
        if idx is None:
            rows.append(current)
        else:
            rows[idx] = current
    country["trade"] = rows
    bars = [
        {"name": item["name"], "pct": item["pct"], "valueLabel": item.get("valueUsd")}
        for item in (pack.get("export") or [])
        if item.get("pct") is not None
    ]
    socio = country.get("socioeconomics")
    if socio is not None and bars:
        socio["exportPartnerBars"] = bars


def patch_captions(countries: list[dict]) -> None:
    cod = next(c for c in countries if c["iso3"] == "COD")
    cod["energy"]["exportShare"] = (
        "медь+кобальт ≈ до ~90% товарного экспорта (BCC/пересказ 2024: медь ~79%, кобальт ~11%); "
        "нефть сырая — малая доля. Нефтепродукты HS 271000 — около $9,04 млрд, первое место импорта 2023 года по WITS "
        "(9 038 689,67 тыс. USD)."
    )
    for fact in cod["energy"]["facts"]:
        if fact.get("label") == "Импорт нефтепродуктов":
            fact["value"] = "около $9,04 млрд"
            fact["year"] = "2023"
            fact["asOf"] = "2023"
            fact["note"] = "WITS / UN Comtrade, HS 271000, 9 038 689,67 тыс. USD, первая статья импорта 2023 года"
            fact["sourceUrl"] = (
                "https://wits.worldbank.org/trade/comtrade/en/country/ZAR/year/2023/"
                "tradeflow/Imports/partner/ALL/product/271000"
            )
    egy = next(c for c in countries if c["iso3"] == "EGY")
    gas_url = "https://data.worldbank.org/indicator/EG.ELC.NGAS.ZS?locations=EG"
    egy["summary"] = (
        "Военный и энергоузловой игрок Сев. Африки. Газ (Zohr) с пика пошёл вниз; с 2024 снова нетто-импортёр СПГ. "
        "Доля газа в выработке электроэнергии — 76,9% в 2024 году (IEA через WDI EG.ELC.NGAS.ZS; на 2025 значения нет). "
        "ВТС с ДРК — нет данных в наборе."
    )
    egy["energy"]["exportShare"] = (
        "В 2022+ был нетто-экспортёр СПГ; позже — нетто-импортёр. "
        "Доля газа в выработке электроэнергии в 2024 году — 76,9% (IEA через WDI EG.ELC.NGAS.ZS)."
    )
    for actor in egy["energy"].get("buyers") or []:
        if "80%" in (actor.get("name") or ""):
            actor["name"] = "Внутренние ТЭС"
            actor["role"] = "газ для электроэнергии: 76,9% выработки в 2024 (IEA через WDI)"
            actor["asOf"] = "2024"
            actor["sourceUrl"] = gas_url
    for fact in egy["energy"]["facts"]:
        if fact.get("label") == "Доля газа в электроэнергии":
            fact["value"] = "76,9%"
            fact["year"] = "2024"
            fact["asOf"] = "2024"
            fact["note"] = "IEA через WDI EG.ELC.NGAS.ZS, выпуск 11.11.2026. На 2025 год значения в ряде нет."
            fact["sourceUrl"] = gas_url
            fact["unit"] = "%"
    for fact in egy.get("interestingFacts") or []:
        if fact.get("label") == "Газ = свет":
            fact["value"] = (
                "76,9% электроэнергии в 2024 году на газе (IEA через WDI): "
                "срыв upstream бьёт по городам и валюте"
            )
            fact["asOf"] = "2024"
            fact["year"] = "2024"
            fact["sourceUrl"] = gas_url


def main() -> None:
    countries = json.loads(COUNTRIES.read_text())
    archive = snapshot_archive(countries)
    if len(archive["slots"]) != 540:
        raise SystemExit(f"archive slots {len(archive['slots'])}, expected 540")
    if not ARCHIVE.exists():
        ARCHIVE.write_text(json.dumps(archive, ensure_ascii=False, indent=2) + "\n")
    else:
        saved = json.loads(ARCHIVE.read_text())
        if saved.get("slots") != archive["slots"] and len(saved.get("slots") or []) == 540:
            # Повторный запуск уже сменил карточки. Архив на диске — источник 2022.
            archive = saved
        elif saved.get("slots") != archive["slots"]:
            raise SystemExit("архив 2022 на диске не совпал с текущими долями и не полон")
    isos = [c["iso3"] for c in countries if c["iso3"] != "ESH"]
    fetched = fetch_all(isos)
    ready = 0
    missing = []
    for iso in isos:
        pack = fetched["countries"].get(iso) or {}
        if pack.get("export") and pack.get("import"):
            ready += 1
        else:
            missing.append(iso)
    print(f"ready {ready}/{len(isos)} missing {missing}")
    if ready < len(isos) - 2:
        raise SystemExit("слишком мало стран с 2024 годом — карточки не перезаписаны")
    for country in countries:
        if country["iso3"] == "ESH":
            continue
        apply_trade(country, fetched)
    patch_captions(countries)
    COUNTRIES.write_text(json.dumps(countries, ensure_ascii=False, indent=2) + "\n")
    print(f"wrote {COUNTRIES}")


if __name__ == "__main__":
    main()

#!/usr/bin/env python3
"""
Enrich socioeconomic block for all 55 African countries.

Sources (no invented figures):
  - World Bank WDI API (keyless): GDP, population, unemployment, poverty,
    inflation, debt, FDI, life expectancy, urbanisation, electricity
  - UNDP HDR composite HDI where publicly listed (optional cache)
  - ESH: honest non-WDI proxies / alternatives with sovereignty caveats
    (no fake BACI / no invented GDP)

Usage:
  python3 scripts/enrich_socioeconomics.py --fetch
  python3 scripts/enrich_socioeconomics.py --apply
  python3 scripts/enrich_socioeconomics.py --fetch --apply
"""
from __future__ import annotations

import argparse
import json
import time
import urllib.request
from copy import deepcopy
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
COUNTRIES_PATH = ROOT / "src/data/countries.json"
WB_CACHE = ROOT / "scripts/wb_socio_cache.json"
HDI_CACHE = ROOT / "scripts/hdi_cache.json"
HDI_CSV = ROOT / "scripts/hdi_owid.csv"

UA = {
    "User-Agent": "afrika-map-socio/1.0 (+https://arm.gorelikov.ae)",
    "Accept": "application/json",
}
WB_SKIP = {"ESH"}

# label_ru, unit, url, series_id, fmt_kind
WDI: dict[str, tuple[str, str, str, str, str]] = {
    "NY.GDP.MKTP.CD": (
        "ВВП (текущие USD)",
        "USD",
        "https://data.worldbank.org/indicator/NY.GDP.MKTP.CD",
        "gdpUsd",
        "usd",
    ),
    "NY.GDP.MKTP.PP.CD": (
        "ВВП PPP (международные $)",
        "PPP USD",
        "https://data.worldbank.org/indicator/NY.GDP.MKTP.PP.CD",
        "gdpPpp",
        "usd",
    ),
    "NY.GDP.PCAP.CD": (
        "ВВП на душу (текущие USD)",
        "USD/чел.",
        "https://data.worldbank.org/indicator/NY.GDP.PCAP.CD",
        "gdpPerCapita",
        "usd_pc",
    ),
    "SP.POP.TOTL": (
        "Население",
        "чел.",
        "https://data.worldbank.org/indicator/SP.POP.TOTL",
        "population",
        "pop",
    ),
    "SP.POP.GROW": (
        "Прирост населения",
        "%/год",
        "https://data.worldbank.org/indicator/SP.POP.GROW",
        "populationGrowth",
        "pct",
    ),
    "SL.UEM.TOTL.ZS": (
        "Безработица (ILO model)",
        "%",
        "https://data.worldbank.org/indicator/SL.UEM.TOTL.ZS",
        "unemployment",
        "pct",
    ),
    "SI.POV.NAHC": (
        "Бедность (нац. линия)",
        "%",
        "https://data.worldbank.org/indicator/SI.POV.NAHC",
        "povertyNational",
        "pct",
    ),
    "SI.POV.DDAY": (
        "Бедность ($3,00/день, ППС 2021)",
        "%",
        "https://data.worldbank.org/indicator/SI.POV.DDAY",
        "poverty300",
        "pct",
    ),
    "SI.POV.LMIC": (
        "Бедность ($4,20/день, ППС 2021)",
        "%",
        "https://data.worldbank.org/indicator/SI.POV.LMIC",
        "poverty420",
        "pct",
    ),
    "FP.CPI.TOTL.ZG": (
        "Инфляция CPI",
        "%/год",
        "https://data.worldbank.org/indicator/FP.CPI.TOTL.ZG",
        "inflation",
        "pct",
    ),
    "GC.DOD.TOTL.GD.ZS": (
        "Госдолг (% ВВП)",
        "% ВВП",
        "https://data.worldbank.org/indicator/GC.DOD.TOTL.GD.ZS",
        "govDebt",
        "pct",
    ),
    "DT.DOD.DECT.GN.ZS": (
        "Внешний долг (% ВНД)",
        "% ВНД",
        "https://data.worldbank.org/indicator/DT.DOD.DECT.GN.ZS",
        "externalDebt",
        "pct",
    ),
    "BX.KLT.DINV.WD.GD.ZS": (
        "FDI net inflows (% ВВП)",
        "% ВВП",
        "https://data.worldbank.org/indicator/BX.KLT.DINV.WD.GD.ZS",
        "fdi",
        "pct",
    ),
    "SP.DYN.LE00.IN": (
        "Ожидаемая продолжительность жизни",
        "лет",
        "https://data.worldbank.org/indicator/SP.DYN.LE00.IN",
        "lifeExpectancy",
        "years",
    ),
    "SP.URB.TOTL.IN.ZS": (
        "Городское население",
        "%",
        "https://data.worldbank.org/indicator/SP.URB.TOTL.IN.ZS",
        "urbanisation",
        "pct",
    ),
    "EG.ELC.ACCS.ZS": (
        "Доступ к электроэнергии",
        "%",
        "https://data.worldbank.org/indicator/EG.ELC.ACCS.ZS",
        "electricity",
        "pct",
    ),
    "MS.MIL.XPND.CD": (
        "Военные расходы (SIPRI via WDI)",
        "USD",
        "https://data.worldbank.org/indicator/MS.MIL.XPND.CD",
        "milex",
        "usd",
    ),
}

# Commodity labels already in economy facts — used for bar charts
COMMODITY_LABELS = {
    "Топливо в товарном экспорте": "Топливо",
    "Продовольствие в товарном экспорте": "Продовольствие",
    "Руды и металлы в товарном экспорте": "Руды/металлы",
}


def http_json(url: str, retries: int = 4) -> Any:
    last = None
    for i in range(retries):
        try:
            req = urllib.request.Request(url, headers=UA)
            with urllib.request.urlopen(req, timeout=90) as resp:
                return json.load(resp)
        except Exception as e:  # noqa: BLE001
            last = e
            time.sleep(1.5 * (i + 1))
    raise RuntimeError(f"fetch failed {url}: {last}")


def fmt_usd(v: float) -> str:
    if abs(v) >= 1e12:
        return f"${v / 1e12:.2f} трлн"
    if abs(v) >= 1e9:
        return f"${v / 1e9:.2f} млрд"
    if abs(v) >= 1e6:
        return f"${v / 1e6:.1f} млн"
    return f"${v:,.0f}"


def fmt_pop(v: float) -> str:
    if v >= 1e9:
        return f"{v / 1e9:.2f} млрд"
    if v >= 1e6:
        return f"{v / 1e6:.2f} млн"
    if v >= 1e3:
        return f"{v / 1e3:.1f} тыс."
    return f"{v:.0f}"


def fmt_pct(v: float) -> str:
    return f"{v:.1f}%"


def fmt_years(v: float) -> str:
    return f"{v:.1f} лет"


def fmt_value(v: float, kind: str) -> str:
    if kind == "usd":
        return fmt_usd(v)
    if kind == "usd_pc":
        return f"${v:,.0f}"
    if kind == "pop":
        return fmt_pop(v)
    if kind == "pct":
        return fmt_pct(v)
    if kind == "years":
        return fmt_years(v)
    return f"{v:.2f}"


def series_arrow(by_year: dict[str, float], kind: str, max_points: int = 5) -> tuple[str, str]:
    items = sorted(((int(y), v) for y, v in by_year.items()), key=lambda x: x[0])
    if not items:
        return "", ""
    tail = items[-max_points:]
    vals = " → ".join(fmt_value(v, kind) for _, v in tail)
    if len(tail) == 1:
        years = str(tail[0][0])
    else:
        years = f"{tail[0][0]}–{tail[-1][0]}"
    return vals, years


def latest(by_year: dict[str, float] | None) -> tuple[float | None, str | None]:
    if not by_year:
        return None, None
    y = max(by_year.keys(), key=lambda x: int(x))
    return by_year[y], y


def fact(label: str, value: str, as_of: str, note: str | None = None, url: str | None = None) -> dict:
    d: dict[str, Any] = {"label": label, "value": value, "asOf": as_of, "year": as_of}
    if note:
        d["note"] = note
    if url:
        d["sourceUrl"] = url
    return d


def fetch_wb(isos: list[str]) -> dict:
    cache: dict[str, Any] = {"fetchedAt": time.strftime("%Y-%m-%d"), "indicators": {}}
    query = [i for i in isos if i not in WB_SKIP]
    chunks = [query[i : i + 18] for i in range(0, len(query), 18)]
    for code in WDI:
        print(f"WDI {code}…")
        by_iso: dict[str, dict[str, float]] = {i: {} for i in isos}
        for chunk in chunks:
            countries = ";".join(chunk)
            url = (
                f"https://api.worldbank.org/v2/country/{countries}/indicator/{code}"
                f"?format=json&date=2015:2024&per_page=20000"
            )
            data = http_json(url)
            rows = data[1] if isinstance(data, list) and len(data) > 1 and data[1] else []
            for row in rows:
                iso = row.get("countryiso3code")
                if not iso or iso not in by_iso:
                    continue
                if row.get("value") is None or row.get("value") == "":
                    continue
                by_iso[iso][str(row["date"])] = float(row["value"])
            time.sleep(0.12)
        cache["indicators"][code] = by_iso
    WB_CACHE.write_text(json.dumps(cache, ensure_ascii=False, indent=2) + "\n")
    print(f"wrote {WB_CACHE}")
    return cache


def fetch_hdi(isos: list[str]) -> dict:
    """HDI from Our World in Data (UNDP source), CSV — keyless & stable."""
    import csv
    import urllib.error

    cache: dict[str, Any] = {"fetchedAt": time.strftime("%Y-%m-%d"), "countries": {}, "note": ""}
    url = "https://ourworldindata.org/grapher/human-development-index.csv"
    try:
        req = urllib.request.Request(url, headers={**UA, "Accept": "text/csv"})
        with urllib.request.urlopen(req, timeout=120) as resp:
            text = resp.read().decode("utf-8")
        HDI_CSV.write_text(text)
        by_iso: dict[str, dict[str, float]] = {i: {} for i in isos}
        for row in csv.DictReader(text.splitlines()):
            code = (row.get("Code") or "").strip()
            if code not in by_iso:
                continue
            y = row.get("Year")
            v = row.get("Human Development Index")
            if not y or v is None or v == "":
                continue
            try:
                yi = int(y)
            except ValueError:
                continue
            if yi < 2015:
                continue
            by_iso[code][str(yi)] = float(v)
        cache["countries"] = {k: v for k, v in by_iso.items() if v}
        cache["note"] = (
            f"OWID grapher human-development-index.csv (UNDP); "
            f"{len(cache['countries'])} countries, years≥2015"
        )
        cache["sourceUrl"] = "https://ourworldindata.org/grapher/human-development-index"
    except (urllib.error.URLError, TimeoutError, OSError, ValueError) as e:
        # Fallback to on-disk CSV if present
        if HDI_CSV.exists():
            by_iso = {i: {} for i in isos}
            for row in csv.DictReader(HDI_CSV.read_text().splitlines()):
                code = (row.get("Code") or "").strip()
                if code not in by_iso:
                    continue
                y = row.get("Year")
                v = row.get("Human Development Index")
                if not y or not v:
                    continue
                try:
                    yi = int(y)
                except ValueError:
                    continue
                if yi < 2015:
                    continue
                by_iso[code][str(yi)] = float(v)
            cache["countries"] = {k: v for k, v in by_iso.items() if v}
            cache["note"] = f"HDI from local {HDI_CSV.name} after fetch error: {e}"
        else:
            cache["note"] = f"HDI fetch skipped: {e}"
            print(cache["note"])
    HDI_CACHE.write_text(json.dumps(cache, ensure_ascii=False, indent=2) + "\n")
    print(f"wrote {HDI_CACHE} ({len(cache['countries'])} isos)")
    return cache


def parse_latest_pct_from_arrow(value: str) -> float | None:
    """Parse last pct from strings like '0.6% → 0.7% → 1.3%'."""
    if not value or "%" not in value:
        return None
    parts = [p.strip() for p in value.replace("→", "→").split("→")]
    last = parts[-1]
    try:
        return float(last.replace("%", "").replace(",", ".").strip())
    except ValueError:
        return None


def commodity_bars(c: dict) -> list[dict]:
    out = []
    for e in c.get("economy") or []:
        label = e.get("label") or ""
        short = COMMODITY_LABELS.get(label)
        if not short:
            continue
        pct = parse_latest_pct_from_arrow(e.get("value") or "")
        if pct is None:
            continue
        out.append({"name": short, "pct": round(pct, 1)})
    return out


def export_partner_bars(c: dict) -> tuple[list[dict], str | None, str | None]:
    for row in c.get("trade") or []:
        if row.get("role") != "export":
            continue
        shares = row.get("partnerShares") or []
        bars = []
        for s in shares[:5]:
            if s.get("pct") is None:
                continue
            bars.append(
                {
                    "name": s.get("name") or "—",
                    "pct": float(s["pct"]),
                    "valueLabel": s.get("valueUsd") or None,
                }
            )
        as_of = row.get("asOf") or row.get("year")
        src = row.get("sourceUrl")
        return bars, as_of, src
    return [], None, None


def build_series(by_year: dict[str, float], meta: tuple[str, str, str, str, str], max_points: int = 10) -> dict | None:
    items = sorted(((int(y), v) for y, v in by_year.items()), key=lambda x: x[0])
    if len(items) < 2:
        if len(items) == 1:
            items = items  # allow single point series for completeness; charts need 2+
        else:
            return None
    tail = items[-max_points:]
    label, unit, url, sid, _kind = meta
    return {
        "id": sid,
        "label": label,
        "unit": unit,
        "points": [{"year": y, "value": round(v, 6) if abs(v) < 1e6 else round(v, 2)} for y, v in tail],
        "asOf": f"{tail[0][0]}–{tail[-1][0]}" if len(tail) > 1 else str(tail[0][0]),
        "sourceUrl": url,
        "note": "World Bank WDI",
    }


def esh_socio() -> dict:
    """Honest non-WDI proxies for Western Sahara — no fake GDP/BACI."""
    facts = [
        fact(
            "Статус статистики",
            "Отдельного ISO ESH в World Bank WDI нет; макроряды часто вложены в Марокко — ВВП/безработица/бедность как суверенные индикаторы не публикуются",
            "2024–2025",
            "Суверенитет оспаривается; не использовать MAR WDI как «ВВП ESH»",
            "https://www.un.org/dppa/decolonization/en/nsgt/western-sahara",
        ),
        fact(
            "Фосфатный экспорт (прокси выручки)",
            "≈1,45 млн т руды / ~$319 млн (2024); 1,6 млн т (2023)",
            "2024",
            "WSRW P for Plunder — vessel tracking, не офиц. госстат",
            "https://wsrw.org/en/news/these-are-the-clients-of-moroccos-phosphate-plunder",
        ),
        fact(
            "Рыболовство (выгрузки, прокси АПК/занятости)",
            "1,098 млн т / ≈€633 млн (2022); экспорт в ЕС 129,2 тыс. т / ≈€504 млн",
            "2022",
            "EC SWD(2024) 57 — данные Марокко по Laâyoune–Sakia El Hamra и Dakhla–Oued Ed-Dahab",
            "https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=SWD:2024:57:FIN",
        ),
        fact(
            "Беженцы / гуманитарный контур (Тиндуф)",
            "UNHCR WASH ~173 600 сахарави; ≈1,55 млн м³ воды (2024)",
            "2024",
            "Лагеря в Алжире — вне территории ESH; важный социально-демографический контур конфликта",
            "https://www.unhcr.org/us/sites/en-us/files/2025-06/algeria_arr_2024_10.pdf",
        ),
        fact(
            "Население (оценки, не WDI)",
            "Оценки на территории сильно расходятся; офиц. перепись ESH как суверенного государства отсутствует",
            "2024–2025",
            "Не публикуем вымышленный ряд населения; см. UN decolonization + UNHCR по лагерям",
            "https://www.un.org/dppa/decolonization/en/nsgt/western-sahara",
        ),
        fact(
            "ВВП / безработица / бедность",
            "нет сопоставимого суверенного ряда WDI/ILO/нацстата",
            "2024–2025",
            "Не подставляем MAR-прокси без явной пометки — здесь осознанный gap",
            "https://data.worldbank.org/",
        ),
    ]
    return {
        "summary": (
            "Западная Сахара (НЕСГТ): отдельного макроконтура World Bank нет. "
            "В блоке — честные прокси (фосфаты WSRW, рыба EC SWD, беженцы UNHCR) "
            "и явные gap по ВВП/населению/безработице/бедности без подстановки марокканских рядов."
        ),
        "facts": facts,
        "series": [],
        "exportPartnerBars": [],
        "commodityBars": [],
        "confidence": "medium",
        "sources": [
            "https://www.un.org/dppa/decolonization/en/nsgt/western-sahara",
            "https://wsrw.org/",
            "https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=SWD:2024:57:FIN",
            "https://www.unhcr.org/",
        ],
        "note": "Нет WDI ISO ESH; прокси с caveat суверенитета; без фейкового BACI/GDP",
        "asOf": "2022–2025",
        "sourceUrl": "https://www.un.org/dppa/decolonization/en/nsgt/western-sahara",
    }


def enrich_country(c: dict, wb: dict, hdi: dict) -> None:
    iso = c["iso3"]
    if iso == "ESH":
        c["socioeconomics"] = esh_socio()
        # Agro facts gap-fill from same open sources (no invented yields)
        agro = c.get("agriculture") or {}
        agro_facts = list(agro.get("facts") or [])
        labels = {f.get("label") for f in agro_facts}
        extras = [
            fact(
                "Рыболовство (выгрузки)",
                "1,098 млн т / ≈€633 млн (2022)",
                "2022",
                "EC SWD(2024) 57 — территории Laâyoune–Dakhla; статус оспаривается",
                "https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=SWD:2024:57:FIN",
            ),
            fact(
                "Земледелие",
                "Крайне ограничено (пустыня/оазисы); якорь — пелагика и переработка",
                "2024",
                "Качественный профиль, не WDI урожайность",
                "https://www.un.org/dppa/decolonization/en/nsgt/western-sahara",
            ),
        ]
        for f in extras:
            if f["label"] not in labels:
                agro_facts.append(f)
                labels.add(f["label"])
        agro["facts"] = agro_facts
        if not agro.get("foodExport") or "нет данных" in (agro.get("foodExport") or "").lower():
            agro["foodExport"] = "Рыба/морепродукты в ЕС ≈129 тыс. т / €504 млн (2022, EC SWD)"
        c["agriculture"] = agro
        # Keep dataLevel partial — sovereignty / thin macro
        c["dataLevel"] = "partial"
        return

    ind = {code: (wb.get("indicators", {}).get(code, {}) or {}).get(iso, {}) for code in WDI}
    facts: list[dict] = []
    series: list[dict] = []

    for code, meta in WDI.items():
        label, unit, url, sid, kind = meta
        by_year = ind.get(code) or {}
        if not by_year:
            continue
        arrow, years = series_arrow(by_year, kind, max_points=5)
        if arrow:
            note = "World Bank WDI"
            if code == "SI.POV.DDAY":
                note = (
                    "Текущий ряд WDI SI.POV.DDAY (выпуск 11.11.2026): $3,00 в день, ППС 2021. "
                    "Старая линия $2,15 (ППС 2017) к этому ряду не относится."
                )
            elif code == "SI.POV.LMIC":
                note = (
                    "Текущий ряд WDI SI.POV.LMIC (выпуск 11.11.2026): $4,20 в день, ППС 2021. "
                    "Старая линия $3,65 (ППС 2017) к этому ряду не относится."
                )
            facts.append(fact(label, arrow, years, note, url))
        s = build_series(by_year, meta)
        if s and len(s["points"]) >= 2:
            # Prefer chart series for core macros + electricity + milex
            if sid in {
                "gdpUsd",
                "gdpPpp",
                "population",
                "unemployment",
                "inflation",
                "electricity",
                "milex",
                "lifeExpectancy",
                "urbanisation",
                "gdpPerCapita",
            }:
                series.append(s)

    # HDI
    hdi_years = (hdi.get("countries") or {}).get(iso) or {}
    if hdi_years:
        arrow, years = series_arrow(hdi_years, "years", max_points=5)
        # HDI is 0–1 index — format specially
        items = sorted(((int(y), v) for y, v in hdi_years.items()), key=lambda x: x[0])
        tail = items[-5:]
        arrow = " → ".join(f"{v:.3f}" for _, v in tail)
        years = f"{tail[0][0]}–{tail[-1][0]}" if len(tail) > 1 else str(tail[0][0])
        facts.append(
            fact(
                "HDI (UNDP via OWID)",
                arrow,
                years,
                "Our World in Data · UNDP Human Development Index",
                "https://ourworldindata.org/grapher/human-development-index",
            )
        )
        if len(tail) >= 2:
            series.append(
                {
                    "id": "hdi",
                    "label": "HDI (UNDP)",
                    "unit": "индекс 0–1",
                    "points": [{"year": y, "value": round(v, 4)} for y, v in tail],
                    "asOf": years,
                    "sourceUrl": "https://ourworldindata.org/grapher/human-development-index",
                    "note": "UNDP via Our World in Data",
                }
            )

    # Honest gaps for sparse reporters (e.g. ERI GDP)
    if not (ind.get("NY.GDP.MKTP.CD") or {}):
        facts.insert(
            0,
            fact(
                "ВВП (текущие USD)",
                "нет опубликованного ряда WDI за 2015–2024",
                "2015–2024",
                "World Bank не публикует значения для этой ISO в окне; не выдумываем",
                "https://data.worldbank.org/indicator/NY.GDP.MKTP.CD",
            ),
        )

    # Partner / commodity bars
    partner_bars, p_asof, p_src = export_partner_bars(c)
    commod = commodity_bars(c)

    # Summary from latest GDP + pop + unemployment
    gdp_v, gdp_y = latest(ind.get("NY.GDP.MKTP.CD"))
    pop_v, pop_y = latest(ind.get("SP.POP.TOTL"))
    u_v, u_y = latest(ind.get("SL.UEM.TOTL.ZS"))
    bits = []
    if gdp_v is not None:
        bits.append(f"ВВП {fmt_usd(gdp_v)} ({gdp_y})")
    if pop_v is not None:
        bits.append(f"население {fmt_pop(pop_v)} ({pop_y})")
    if u_v is not None:
        bits.append(f"безработица {fmt_pct(u_v)} ({u_y})")
    summary = (
        "Макропрофиль по World Bank WDI"
        + (f": {'; '.join(bits)}." if bits else ".")
        + " Бедность и госдолг — где ряд опубликован; иначе gap."
    )
    socio_note = "WDI keyless API; poverty/debt coverage неполное по странам"
    if iso == "ZMB" and gdp_v is not None and pop_v is not None and u_v is not None:
        summary = (
            "Валюта держится на меди. "
            f"В {gdp_y} году ВВП в текущих долларах — {fmt_usd(gdp_v).replace('$', '').replace('.', ',')}, "
            f"население — {fmt_pop(pop_v).replace('.', ',')}, "
            f"безработица — {fmt_pct(u_v).replace('.', ',')}."
        )
        socio_note = ""

    sources = [
        "https://data.worldbank.org/",
        "https://ilostat.ilo.org/",
    ]
    if hdi_years:
        sources.append("https://hdr.undp.org/")

    # Confidence
    core = sum(
        1
        for code in (
            "NY.GDP.MKTP.CD",
            "SP.POP.TOTL",
            "SL.UEM.TOTL.ZS",
            "NY.GDP.PCAP.CD",
            "FP.CPI.TOTL.ZG",
        )
        if ind.get(code)
    )
    conf = "high" if core >= 4 else ("medium" if core >= 2 else "low")

    as_ofs = []
    for f in facts:
        if f.get("asOf"):
            as_ofs.append(f["asOf"])
    as_of = as_ofs[0] if as_ofs else "2015–2024"

    c["socioeconomics"] = {
        "summary": summary,
        "facts": facts,
        "series": series,
        "exportPartnerBars": partner_bars,
        "commodityBars": commod,
        "confidence": conf,
        "sources": sources,
        "note": socio_note,
        "asOf": as_of,
        "sourceUrl": "https://data.worldbank.org/",
    }

    # Also surface key socio facts into economy (merge, don't wipe trade facts)
    socio_into_econ = []
    for label_key in (
        "ВВП (текущие USD)",
        "ВВП на душу (текущие USD)",
        "Население",
        "Безработица (ILO model)",
        "Бедность (нац. линия)",
        "Бедность ($3,00/день, ППС 2021)",
        "Инфляция CPI",
    ):
        hit = next((f for f in facts if f["label"] == label_key), None)
        if hit:
            socio_into_econ.append(hit)
    econ = list(c.get("economy") or [])
    have = {f.get("label") for f in econ}
    for f in socio_into_econ:
        if f["label"] not in have:
            # Insert near front after Профиль if present
            insert_at = 1 if econ and (econ[0].get("label") or "").startswith("Профиль") else 0
            econ.insert(insert_at, f)
            have.add(f["label"])
            insert_at += 1
        else:
            for i, old in enumerate(econ):
                if old.get("label") == f["label"]:
                    # refresh WDI rows
                    if "data.worldbank.org" in (f.get("sourceUrl") or ""):
                        econ[i] = {**old, **f}
                    break
    c["economy"] = econ

    # Honest dataLevel: don't auto-promote to rich (curated depth); keep rich; ensure not minimal
    if c.get("dataLevel") == "minimal":
        c["dataLevel"] = "partial"
    # If already rich, keep. If partial and has deep VTS+energy+socio, still partial unless curated.
    # Recompute a light flag: countries with full socio core stay at least partial.
    if c.get("dataLevel") not in ("rich", "partial"):
        c["dataLevel"] = "partial"


def recompute_data_levels(countries: list[dict]) -> None:
    """Honest levels: rich stays curated; partial if solid open-data card; ESH forced partial."""
    for c in countries:
        if c.get("iso3") == "ESH":
            c["dataLevel"] = "partial"
            continue
        if c.get("dataLevel") == "rich":
            continue
        socio = c.get("socioeconomics") or {}
        facts_n = len(socio.get("facts") or [])
        series_n = len(socio.get("series") or [])
        has_trade = any((t.get("partnerShares") or []) for t in (c.get("trade") or []))
        has_agro = bool(c.get("agriculture"))
        has_log = bool(c.get("logistics"))
        # Promote to rich only if already had curated depth signals (suppliers + agreements + needs)
        curated = (
            len([s for s in (c.get("suppliers") or []) if s.get("confidence") not in (None, "none")])
            >= 3
            and len(c.get("agreements") or []) >= 1
            and len(c.get("marketNeeds") or []) >= 2
        )
        if curated and facts_n >= 8 and series_n >= 4 and has_trade and has_agro and has_log:
            c["dataLevel"] = "rich"
        else:
            c["dataLevel"] = "partial"


def apply(wb: dict, hdi: dict) -> None:
    countries = json.loads(COUNTRIES_PATH.read_text())
    for c in countries:
        before = deepcopy(c.get("socioeconomics"))
        enrich_country(c, wb, hdi)
        _ = before
    recompute_data_levels(countries)
    COUNTRIES_PATH.write_text(json.dumps(countries, ensure_ascii=False, indent=2) + "\n")
    print(f"wrote {COUNTRIES_PATH} ({len(countries)} countries)")

    # Coverage report to stdout
    cov = {
        "gdpUsd": 0,
        "population": 0,
        "unemployment": 0,
        "povertyAny": 0,
        "inflation": 0,
        "govDebt": 0,
        "externalDebt": 0,
        "fdi": 0,
        "hdi": 0,
        "seriesGdp": 0,
        "seriesPop": 0,
        "partnerBars": 0,
    }
    for c in countries:
        s = c.get("socioeconomics") or {}
        labels = {f.get("label") for f in (s.get("facts") or [])}
        ids = {x.get("id") for x in (s.get("series") or [])}
        if "ВВП (текущие USD)" in labels or c["iso3"] == "ESH":
            if "ВВП (текущие USD)" in labels:
                cov["gdpUsd"] += 1
        if "Население" in labels:
            cov["population"] += 1
        if "Безработица (ILO model)" in labels:
            cov["unemployment"] += 1
        if any("Бедность" in (lb or "") for lb in labels):
            cov["povertyAny"] += 1
        if "Инфляция CPI" in labels:
            cov["inflation"] += 1
        if "Госдолг (% ВВП)" in labels:
            cov["govDebt"] += 1
        if "Внешний долг (% ВНД)" in labels:
            cov["externalDebt"] = cov.get("externalDebt", 0) + 1
        if "FDI net inflows (% ВВП)" in labels:
            cov["fdi"] += 1
        if "HDI" in " ".join(labels):
            cov["hdi"] += 1
        if "gdpUsd" in ids:
            cov["seriesGdp"] += 1
        if "population" in ids:
            cov["seriesPop"] += 1
        if s.get("exportPartnerBars"):
            cov["partnerBars"] += 1
    print("coverage:", json.dumps(cov, ensure_ascii=False))


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--fetch", action="store_true")
    ap.add_argument("--apply", action="store_true")
    args = ap.parse_args()
    if not args.fetch and not args.apply:
        ap.error("pass --fetch and/or --apply")

    countries = json.loads(COUNTRIES_PATH.read_text())
    isos = [c["iso3"] for c in countries]

    wb = None
    hdi = None
    if args.fetch:
        wb = fetch_wb(isos)
        hdi = fetch_hdi(isos)
    else:
        if WB_CACHE.exists():
            wb = json.loads(WB_CACHE.read_text())
        if HDI_CACHE.exists():
            hdi = json.loads(HDI_CACHE.read_text())

    if args.apply:
        if wb is None:
            raise SystemExit(f"missing {WB_CACHE}; run --fetch first")
        if hdi is None:
            hdi = {"countries": {}, "note": "no HDI cache"}
        apply(wb, hdi)


if __name__ == "__main__":
    main()

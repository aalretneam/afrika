#!/usr/bin/env python3
"""Точечные правки аудита 6 декабря 2026: направление торговли, единицы, партнёры, курс, milex.

Числа только из локальных кэшей WDI / уже опубликованных рядов. Новые величины не выдумываются.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from enrich_trade_agro_logistics import dedupe_cooperation  # noqa: E402
from partner_iso import iso3_for  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
COUNTRIES = ROOT / "src/data/countries.json"
TRADE = ROOT / "scripts/wb_trade_agro_cache.json"
REFRESH = ROOT / "scripts/wb_refresh_cache.json"
WDI_MILEX = "https://data.worldbank.org/indicator/MS.MIL.XPND.CD"
TENTH_BN = 1e8  # $0,1 млрд

DDAY_OLD = "Бедность ($2.15/день, 2017 PPP)"
DDAY_NEW = "Бедность ($3,00/день, ППС 2021)"
DDAY_NOTE = (
    "Текущий ряд WDI SI.POV.DDAY (выпуск 11.11.2026): $3,00 в день, ППС 2021. "
    "Старая линия $2,15 (ППС 2017) к этому ряду не относится."
)
LMIC_OLD = "Бедность ($3.65/день, 2017 PPP)"
LMIC_NEW = "Бедность ($4,20/день, ППС 2021)"
LMIC_NOTE = (
    "Текущий ряд WDI SI.POV.LMIC (выпуск 11.11.2026): $4,20 в день, ППС 2021. "
    "Старая линия $3,65 (ППС 2017) к этому ряду не относится."
)

ZIG_BREAK = {
    "afterYear": 2024,
    "transitionYear": 2024,
    "label": "Введение ZiG 5 апреля 2024: единицы несопоставимы, линия не соединяется",
    "beforeUnit": "LCU/USD до ZiG",
    "afterUnit": "ZiG/USD",
}


def latest(by_year: dict) -> tuple[float, str] | None:
    if not by_year:
        return None
    y = max(by_year, key=lambda k: int(k))
    return float(by_year[y]), str(y)


def goods_line(ind: dict, direction: str) -> str | None:
    if direction == "import":
        pairs = [
            ("TM.VAL.FUEL.ZS.UN", "топливо", "имп."),
            ("TM.VAL.FOOD.ZS.UN", "продовольствие", "имп."),
        ]
    else:
        pairs = [
            ("TX.VAL.FUEL.ZS.UN", "топливо", "эксп."),
            ("TX.VAL.FOOD.ZS.UN", "продовольствие", "эксп."),
            ("TX.VAL.MMTL.ZS.UN", "руды/металлы", "эксп."),
        ]
    bits = []
    for code, label, tag in pairs:
        hit = latest(ind.get(code) or {})
        if not hit:
            continue
        v, y = hit
        bits.append(f"{label} {v:.1f}% {tag} ({y})")
    return "; ".join(bits) if bits else None


def series_tail(by_year: dict, kind: str) -> tuple[str, str] | None:
    if not by_year:
        return None
    items = sorted((int(y), float(v)) for y, v in by_year.items())
    tail = items[-4:]
    if kind == "score":
        vals = " → ".join(f"{v:.2f}" for _, v in tail) + " балла"
    else:
        vals = " → ".join(f"{v:.2f}" for _, v in tail) + " кг/га"
    years = str(tail[0][0]) if len(tail) == 1 else f"{tail[0][0]}–{tail[-1][0]}"
    return vals, years


def walk_facts(node, fn) -> None:
    if isinstance(node, dict):
        if isinstance(node.get("label"), str) and isinstance(node.get("value"), str):
            fn(node)
        for v in node.values():
            walk_facts(v, fn)
    elif isinstance(node, list):
        for v in node:
            walk_facts(v, fn)


def stamp_iso(share: dict) -> None:
    if share.get("iso3"):
        return
    iso = iso3_for(share.get("name")) or iso3_for(share.get("nameEn"))
    if iso:
        share["iso3"] = iso


def ru_1(v: float) -> str:
    return f"{v:.1f}".replace(".", ",")


def fmt_rate_ru(v: float) -> str:
    if v >= 1000:
        return f"{v:,.1f}".replace(",", " ").replace(".", ",")
    if v >= 100:
        return f"{v:.2f}".replace(".", ",")
    if v >= 10:
        return f"{v:.3f}".replace(".", ",")
    return f"{v:.4f}".replace(".", ",")


def apply_fx(c: dict) -> None:
    cur = c.get("currency") or {}
    iso = c["iso3"]
    if iso == "ZWE":
        cur["summary"] = (
            "ZiG / наследие мультивалютного режима (ZWG): официальный ряд WDI PA.NUS.FCRF "
            "не соединяется через введение ZiG 5 апреля 2024. 2024 — переходный год. "
            "Сквозное изменение курса 2020–2025 не показывается: единицы несопоставимы."
        )
        cur["note"] = (
            "Ряд WDI отражает смену валютных режимов/единиц. "
            "2024 — переходный год; 2025 — единица ZiG. Сквозной процент 2020–2025 скрыт."
        )
        for s in cur.get("series") or []:
            s["breaks"] = [ZIG_BREAK]
            s["note"] = (
                "2024 — переходный год (ZiG с 5 апреля 2024). "
                "Точка 2025 в единицах ZiG и не продолжение ряда 2020–2024."
            )
        cur["factors"] = [
            f
            for f in (cur.get("factors") or [])
            if "укрепление" not in f.get("text", "")
            and "Динамика официального курса" not in f.get("text", "")
            and "-48" not in f.get("text", "")
        ]
        cur["facts"] = [
            f
            for f in (cur.get("facts") or [])
            if not str(f.get("label", "")).startswith("Изменение к USD")
        ]
    elif iso == "COD":
        series = next((s for s in (cur.get("series") or []) if s.get("id") == "fxUsd"), None)
        pts = sorted((series or {}).get("points") or [], key=lambda p: p["year"])
        if len(pts) < 2:
            return
        a, b = float(pts[0]["value"]), float(pts[-1]["value"])
        usd_up = (b / a - 1) * 100
        franc_px = abs((a / b - 1) * 100)
        direction = (
            f"{fmt_rate_ru(a)} → {fmt_rate_ru(b)} CDF за 1 USD. "
            f"Котировка: доллар дорожает на {ru_1(usd_up)}%; "
            f"долларовая цена франка падает примерно на {ru_1(franc_px)}%."
        )
        cur["summary"] = (
            f"Конголезский франк (CDF): официальный курс {direction} "
            f"({pts[0]['year']}–{pts[-1]['year']}, WDI PA.NUS.FCRF)."
        )
        for f in cur.get("factors") or []:
            if "Динамика официального курса" in f.get("text", ""):
                f["text"] = f"Динамика официального курса (WDI PA.NUS.FCRF): {direction}"
        for fact in cur.get("facts") or []:
            if str(fact.get("label", "")).startswith("Изменение к USD"):
                fact["value"] = (
                    f"доллар дорожает на {ru_1(usd_up)}%; "
                    f"долларовая цена франка падает примерно на {ru_1(franc_px)}%"
                )
                fact["note"] = (
                    "Котировка — национальная валюта за 1 USD. "
                    "Рост этого курса значит, что дорожает доллар, а долларовая цена франка падает."
                )


def milex_for(refresh: dict, iso: str) -> dict[str, float]:
    return ((refresh.get("byYear") or {}).get(iso) or {}).get("MS.MIL.XPND.CD") or {}


def apply_milex(c: dict, refresh: dict, stats: dict) -> None:
    iso = c["iso3"]
    wdi = milex_for(refresh, iso)
    if iso == "SDN":
        rest = [r for r in c.get("defenseBudget") or [] if r.get("year") != 2022]
        # Наблюдение $369 млн — это 2021. За 2022 в WDI значения нет.
        exact = wdi.get("2021")
        row_2021 = {
            "year": 2021,
            "observationYear": 2021,
            "usdMillion": 369,
            "milexBasis": "published-rounding",
            "note": "SIPRI via WDI; наблюдение 2021. Значения WDI за 2022 нет.",
            "asOf": "2021",
            "sourceUrl": WDI_MILEX,
        }
        if exact is not None:
            row_2021["exactUsd"] = exact
        row_2022 = {
            "year": 2022,
            "observationYear": 2022,
            "usdMillion": None,
            "milexBasis": "other",
            "note": "Значения WDI MS.MIL.XPND.CD за 2022 нет.",
            "asOf": "2022",
            "sourceUrl": WDI_MILEX,
        }
        # 2021 вставляется перед прежними пустыми годами 2023–2025
        c["defenseBudget"] = [row_2021, row_2022] + [
            r for r in rest if r.get("year") != 2021
        ]
        stats["sudan"] = True

    for row in c.get("defenseBudget") or []:
        if iso == "SDN" and row.get("year") in (2021, 2022):
            continue
        year = str(row.get("year"))
        raw = wdi.get(year)
        published = row.get("usdMillion")
        row["observationYear"] = int(year)
        if raw is None or published is None:
            if row.get("milexBasis") is None:
                row["milexBasis"] = "other"
            continue
        exact = float(raw)
        diff = abs(published * 1e6 - exact)
        if row.get("milexBasis") == "wdi":
            row["exactUsd"] = exact
            row["observationYear"] = int(year)
            continue
        row["exactUsd"] = exact
        if diff <= TENTH_BN:
            row["milexBasis"] = "published-rounding"
            stats["rounding"] += 1
            continue
        old_note = row.get("note") or ""
        row["usdMillion"] = int(round(exact / 1e6))
        row["milexBasis"] = "wdi"
        row["asOf"] = year
        row["sourceUrl"] = WDI_MILEX
        extra = ""
        if "Fact Sheet" in old_note:
            extra = f" Прежняя подпись ({old_note}) — другая публикация, не этот ряд."
        row["note"] = f"SIPRI via WDI; текущие USD.{extra}"
        stats["aligned"].append((iso, int(year), published, exact))


def main() -> None:
    countries = json.loads(COUNTRIES.read_text())
    trade = json.loads(TRADE.read_text())["indicators"]
    refresh = json.loads(REFRESH.read_text())
    stats = {
        "import_fixed": 0,
        "lpi": 0,
        "fert": 0,
        "poverty": 0,
        "partners": 0,
        "deduped": 0,
        "rounding": 0,
        "aligned": [],
        "sudan": False,
        "unmapped": set(),
    }

    for c in countries:
        iso = c["iso3"]
        ind = {code: (trade.get(code) or {}).get(iso) or {} for code in trade}
        exp_goods = goods_line(ind, "export")
        imp_goods = goods_line(ind, "import")
        for row in c.get("trade") or []:
            for share in row.get("partnerShares") or []:
                before = share.get("iso3")
                stamp_iso(share)
                if share.get("iso3") and not before:
                    stats["partners"] += 1
                elif not share.get("iso3") and share.get("name"):
                    stats["unmapped"].add(share["name"])
            if row.get("role") != "import":
                continue
            goods = row.get("goods") or ""
            if "эксп." in goods or (exp_goods and goods == exp_goods):
                if imp_goods:
                    row["goods"] = imp_goods
                else:
                    row.pop("goods", None)
                stats["import_fixed"] += 1

        before_n = len(c.get("cooperationTop5") or [])
        for p in c.get("cooperationTop5") or []:
            if not p.get("iso3"):
                iso_p = iso3_for(p.get("country"))
                if iso_p:
                    p["iso3"] = iso_p
        c["cooperationTop5"] = dedupe_cooperation(c.get("cooperationTop5") or [], "2022")
        if len(c["cooperationTop5"]) < before_n:
            stats["deduped"] += before_n - len(c["cooperationTop5"])

        def fix_fact(fact: dict) -> None:
            url = fact.get("sourceUrl") or ""
            label = fact.get("label") or ""
            if "LP.LPI.OVRL.XQ" in url or label.startswith("LPI"):
                hit = series_tail(ind.get("LP.LPI.OVRL.XQ") or {}, "score")
                if hit:
                    fact["value"], years = hit
                    fact["asOf"] = years
                    fact["year"] = years
                    fact["unit"] = "баллы (1–5)"
                    stats["lpi"] += 1
            elif "AG.CON.FERT.ZS" in url or label.startswith("Удобрения (кг/га"):
                hit = series_tail(ind.get("AG.CON.FERT.ZS") or {}, "kg")
                if hit:
                    fact["value"], years = hit
                    fact["asOf"] = years
                    fact["year"] = years
                    fact["unit"] = "кг/га"
                    stats["fert"] += 1
            elif label == DDAY_OLD or (
                "SI.POV.DDAY" in url and "$2.15" in label
            ):
                fact["label"] = DDAY_NEW
                fact["note"] = DDAY_NOTE
                fact["unit"] = "%"
                stats["poverty"] += 1
            elif label == LMIC_OLD or (
                "SI.POV.LMIC" in url and "$3.65" in label
            ):
                fact["label"] = LMIC_NEW
                fact["note"] = LMIC_NOTE
                fact["unit"] = "%"
                stats["poverty"] += 1

        walk_facts(c, fix_fact)
        apply_fx(c)
        apply_milex(c, refresh, stats)

    COUNTRIES.write_text(json.dumps(countries, ensure_ascii=False, indent=2) + "\n")
    print(f"wrote {COUNTRIES}")
    print("import rows fixed", stats["import_fixed"])
    print("lpi facts", stats["lpi"])
    print("fert facts", stats["fert"])
    print("poverty labels", stats["poverty"])
    print("partner iso stamped", stats["partners"])
    print("cooperation duplicates removed", stats["deduped"])
    print("milex within $0.1bn kept", stats["rounding"])
    print("milex aligned to WDI", stats["aligned"])
    print("sudan", stats["sudan"])
    print("unmapped partners", sorted(stats["unmapped"]))


if __name__ == "__main__":
    main()

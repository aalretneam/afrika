#!/usr/bin/env python3
"""
Enrich trade/energy numeric series + add agriculture & logistics for all 55.

Sources (no invented figures):
  - World Bank WDI API
  - OEC/BACI (CEPII) via api-v2.oec.world for partner shares
  - Curated open-source corridor/port notes with sourceUrl

Usage:
  python3 scripts/enrich_trade_agro_logistics.py --fetch
  python3 scripts/enrich_trade_agro_logistics.py --apply
  python3 scripts/enrich_trade_agro_logistics.py --fetch --apply
"""
from __future__ import annotations

import argparse
import json
import time
import urllib.error
import urllib.parse
import urllib.request
import sys
from copy import deepcopy
from pathlib import Path
from typing import Any

sys.path.insert(0, str(Path(__file__).resolve().parent))
from partner_iso import iso3_for  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
COUNTRIES_PATH = ROOT / "src/data/countries.json"
WB_CACHE = ROOT / "scripts/wb_trade_agro_cache.json"
OEC_CACHE = ROOT / "scripts/oec_partners_cache.json"

UA = {"User-Agent": "afrika-map-enrich/1.0 (+https://arm.gorelikov.ae)", "Accept": "application/json"}
WB_SKIP = {"ESH"}
BACI_YEAR = 2022
OEC_SRC = "https://oec.world/"
BACI_NOTE = "BACI HS6 via OEC/CEPII; доли от суммы партнёров (без World)"

WDI = {
    "NE.EXP.GNFS.CD": ("Экспорт товаров и услуг (текущие USD)", "https://data.worldbank.org/indicator/NE.EXP.GNFS.CD"),
    "NE.IMP.GNFS.CD": ("Импорт товаров и услуг (текущие USD)", "https://data.worldbank.org/indicator/NE.IMP.GNFS.CD"),
    "TX.VAL.MRCH.CD.WT": ("Товарный экспорт (USD)", "https://data.worldbank.org/indicator/TX.VAL.MRCH.CD.WT"),
    "TM.VAL.MRCH.CD.WT": ("Товарный импорт (USD)", "https://data.worldbank.org/indicator/TM.VAL.MRCH.CD.WT"),
    "TX.VAL.FUEL.ZS.UN": ("Топливо в товарном экспорте", "https://data.worldbank.org/indicator/TX.VAL.FUEL.ZS.UN"),
    "TM.VAL.FUEL.ZS.UN": ("Топливо в товарном импорте", "https://data.worldbank.org/indicator/TM.VAL.FUEL.ZS.UN"),
    "TX.VAL.FOOD.ZS.UN": ("Продовольствие в товарном экспорте", "https://data.worldbank.org/indicator/TX.VAL.FOOD.ZS.UN"),
    "TM.VAL.FOOD.ZS.UN": ("Продовольствие в товарном импорте", "https://data.worldbank.org/indicator/TM.VAL.FOOD.ZS.UN"),
    "TX.VAL.MMTL.ZS.UN": ("Руды и металлы в товарном экспорте", "https://data.worldbank.org/indicator/TX.VAL.MMTL.ZS.UN"),
    "NV.AGR.TOTL.ZS": ("С/х, лес, рыба (% ВВП)", "https://data.worldbank.org/indicator/NV.AGR.TOTL.ZS"),
    "AG.LND.AGRI.ZS": ("С/х земли (% площади)", "https://data.worldbank.org/indicator/AG.LND.AGRI.ZS"),
    "AG.LND.ARBL.ZS": ("Пашня (% площади)", "https://data.worldbank.org/indicator/AG.LND.ARBL.ZS"),
    "AG.CON.FERT.ZS": ("Удобрения (кг/га пашни)", "https://data.worldbank.org/indicator/AG.CON.FERT.ZS"),
    "SN.ITK.DEFC.ZS": ("Недоедание (% населения)", "https://data.worldbank.org/indicator/SN.ITK.DEFC.ZS"),
    "EG.ELC.ACCS.ZS": ("Доступ к электроэнергии", "https://data.worldbank.org/indicator/EG.ELC.ACCS.ZS"),
    "EG.ELC.ACCS.RU.ZS": ("Доступ к электроэнергии, сельская местность", "https://data.worldbank.org/indicator/EG.ELC.ACCS.RU.ZS"),
    "NY.GDP.PETR.RT.ZS": ("Нефтяная рента / ВВП", "https://data.worldbank.org/indicator/NY.GDP.PETR.RT.ZS"),
    "EG.FEC.RNEW.ZS": ("ВИЭ в конечном энергопотреблении", "https://data.worldbank.org/indicator/EG.FEC.RNEW.ZS"),
    "IS.SHP.GOOD.TU": ("Контейнерооборот портов (TEU)", "https://data.worldbank.org/indicator/IS.SHP.GOOD.TU"),
    "LP.LPI.OVRL.XQ": ("LPI (Logistics Performance Index)", "https://data.worldbank.org/indicator/LP.LPI.OVRL.XQ"),
}

PARTNER_RU = {
    "China": "Китай",
    "India": "Индия",
    "United States": "США",
    "United States of America": "США",
    "Spain": "Испания",
    "France": "Франция",
    "Germany": "Германия",
    "Italy": "Италия",
    "Netherlands": "Нидерланды",
    "Belgium": "Бельгия",
    "United Kingdom": "Великобритания",
    "United Arab Emirates": "ОАЭ",
    "Saudi Arabia": "Саудовская Аравия",
    "Turkey": "Турция",
    "Türkiye": "Турция",
    "Japan": "Япония",
    "South Korea": "Республика Корея",
    "Korea, Republic of": "Республика Корея",
    "Republic of Korea": "Республика Корея",
    "Brazil": "Бразилия",
    "Russia": "Россия",
    "Russian Federation": "Россия",
    "Switzerland": "Швейцария",
    "Singapore": "Сингапур",
    "Hong Kong": "Гонконг",
    "Hong Kong, China": "Гонконг",
    "Vietnam": "Вьетнам",
    "Viet Nam": "Вьетнам",
    "Indonesia": "Индонезия",
    "Malaysia": "Малайзия",
    "Thailand": "Таиланд",
    "Australia": "Австралия",
    "Canada": "Канада",
    "Mexico": "Мексика",
    "Poland": "Польша",
    "Portugal": "Португалия",
    "Greece": "Греция",
    "Egypt": "Египет",
    "South Africa": "ЮАР",
    "Nigeria": "Нигерия",
    "Morocco": "Марокко",
    "Algeria": "Алжир",
    "Tunisia": "Тунис",
    "Kenya": "Кения",
    "Tanzania": "Танзания",
    "United Republic of Tanzania": "Танзания",
    "Uganda": "Уганда",
    "Rwanda": "Руанда",
    "Zambia": "Замбия",
    "Zimbabwe": "Зимбабве",
    "Angola": "Ангола",
    "Democratic Republic of the Congo": "ДР Конго",
    "Republic of the Congo": "Респ. Конго",
    "Congo": "Респ. Конго",
    "Ghana": "Гана",
    "Cote d'Ivoire": "Кот-д’Ивуар",
    "Ivory Coast": "Кот-д’Ивуар",
    "Senegal": "Сенегал",
    "Cameroon": "Камерун",
    "Ethiopia": "Эфиопия",
    "Mozambique": "Мозамбик",
    "Namibia": "Намибия",
    "Botswana": "Ботсвана",
    "Mauritius": "Маврикий",
    "Madagascar": "Мадагаскар",
    "Mali": "Мали",
    "Niger": "Нигер",
    "Chad": "Чад",
    "Sudan": "Судан",
    "Libya": "Ливия",
    "Gabon": "Габон",
    "Equatorial Guinea": "Экваториальная Гвинея",
    "Guinea": "Гвинея",
    "Benin": "Бенин",
    "Togo": "Того",
    "Burkina Faso": "Буркина-Фасо",
    "Mauritania": "Мавритания",
    "Djibouti": "Джибути",
    "Somalia": "Сомали",
    "Eritrea": "Эритрея",
    "Malawi": "Малави",
    "Lesotho": "Лесото",
    "Eswatini": "Эсватини",
    "Swaziland": "Эсватини",
    "Sierra Leone": "Сьерра-Леоне",
    "Liberia": "Либерия",
    "Gambia": "Гамбия",
    "The Gambia": "Гамбия",
    "Guinea-Bissau": "Гвинея-Бисау",
    "Central African Republic": "ЦАР",
    "Burundi": "Бурунди",
    "South Sudan": "Южный Судан",
    "Sao Tome and Principe": "Сан-Томе и Принсипи",
    "Cabo Verde": "Кабо-Верде",
    "Cape Verde": "Кабо-Верде",
    "Comoros": "Коморы",
    "Seychelles": "Сейшелы",
    "Pakistan": "Пакистан",
    "Bangladesh": "Бангладеш",
    "Iran": "Иран",
    "Iraq": "Ирак",
    "Israel": "Израиль",
    "Oman": "Оман",
    "Qatar": "Катар",
    "Kuwait": "Кувейт",
    "Bahrain": "Бахрейн",
    "Chile": "Чили",
    "Argentina": "Аргентина",
    "Peru": "Перу",
    "Colombia": "Колумбия",
    "Ireland": "Ирландия",
    "Sweden": "Швеция",
    "Norway": "Норвегия",
    "Denmark": "Дания",
    "Finland": "Финляндия",
    "Austria": "Австрия",
    "Czechia": "Чехия",
    "Czech Republic": "Чехия",
    "Romania": "Румыния",
    "Ukraine": "Украина",
    "Taiwan": "Тайвань",
    "Chinese Taipei": "Тайвань",
    "Sri Lanka": "Шри-Ланка",
    "Slovakia": "Словакия",
    "Cyprus": "Кипр",
    "Bahamas": "Багамы",
    "The Bahamas": "Багамы",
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


def fmt_pct(v: float) -> str:
    return f"{v:.1f}%"


def fmt_num(v: float) -> str:
    if abs(v) >= 1e6:
        return f"{v / 1e6:.2f} млн"
    if abs(v) >= 1e3:
        return f"{v:,.0f}"
    return f"{v:.2f}"


# Единица привязана к коду показателя, а не к эвристике «0–100 = %».
UNIT_KIND = {
    "LP.LPI.OVRL.XQ": "score",
    "AG.CON.FERT.ZS": "kg_ha",
    "IS.SHP.GOOD.TU": "teu",
}
UNIT_LABEL = {
    "score": "баллы (1–5)",
    "kg_ha": "кг/га",
    "teu": "TEU",
}


def series_text(
    by_year: dict[str, float], max_points: int = 4, code: str | None = None
) -> tuple[str, str]:
    items = sorted(((int(y), v) for y, v in by_year.items()), key=lambda x: x[0])
    if not items:
        return "", ""
    tail = items[-max_points:]
    kind = UNIT_KIND.get(code or "", "auto")
    if kind == "score":
        # LPI — баллы 1–5, не проценты
        vals = " → ".join(f"{v:.2f}" for _, v in tail) + " балла"
    elif kind == "kg_ha":
        vals = " → ".join(f"{v:.2f}" for _, v in tail) + " кг/га"
    elif kind == "teu":
        vals = " → ".join(fmt_num(v) + " TEU" for _, v in tail)
    elif all(abs(v) >= 1e9 for _, v in tail) or (tail[-1][1] >= 1e9):
        vals = " → ".join(fmt_usd(v) for _, v in tail)
    elif all(0 <= v <= 100.5 for _, v in tail) and max(v for _, v in tail) <= 100.5:
        vals = " → ".join(fmt_pct(v) for _, v in tail)
    else:
        vals = " → ".join(fmt_num(v) for _, v in tail)
    years = "–".join(str(tail[0][0]) if len(tail) == 1 else f"{tail[0][0]}–{tail[-1][0]}")
    if len(tail) == 1:
        years = str(tail[0][0])
    else:
        years = f"{tail[0][0]}–{tail[-1][0]}"
    return vals, years


def fact(
    label: str,
    value: str,
    as_of: str,
    note: str | None = None,
    url: str | None = None,
    unit: str | None = None,
) -> dict:
    d: dict[str, Any] = {"label": label, "value": value, "asOf": as_of, "year": as_of}
    if note:
        d["note"] = note
    if url:
        d["sourceUrl"] = url
    if unit:
        d["unit"] = unit
    return d


def merge_facts(existing: list | None, incoming: list[dict]) -> list[dict]:
    out = list(existing or [])
    have = {f.get("label") for f in out}
    for f in incoming:
        if f["label"] not in have:
            out.append(f)
            have.add(f["label"])
        else:
            # refresh numeric WDI rows in place if same label
            for i, old in enumerate(out):
                if old.get("label") == f["label"] and f.get("sourceUrl") and (
                    (old.get("sourceUrl") or "").startswith("https://data.worldbank.org")
                    or "WDI" in (old.get("note") or "")
                    or old.get("label") == f["label"]
                ):
                    # only overwrite if incoming has sourceUrl to WDI and old looks numeric/placeholder
                    if "data.worldbank.org" in (f.get("sourceUrl") or ""):
                        out[i] = {**old, **f}
                    break
    return out


def partner_ru(name: str) -> str:
    return PARTNER_RU.get(name, name)


def oec_id(iso3: str) -> str:
    return f"af{iso3.lower()}"


def fetch_wb(isos: list[str]) -> dict:
    cache: dict[str, Any] = {"fetchedAt": time.strftime("%Y-%m-%d"), "indicators": {}}
    query = [i for i in isos if i not in WB_SKIP]
    chunks = [query[i : i + 20] for i in range(0, len(query), 20)]
    for code in WDI:
        print(f"WDI {code}…")
        by_iso: dict[str, dict[str, float]] = {i: {} for i in isos}
        for chunk in chunks:
            countries = ";".join(chunk)
            url = (
                f"https://api.worldbank.org/v2/country/{countries}/indicator/{code}"
                f"?format=json&date=2018:2024&per_page=20000"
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
            time.sleep(0.15)
        cache["indicators"][code] = by_iso
    WB_CACHE.write_text(json.dumps(cache, ensure_ascii=False, indent=2) + "\n")
    print(f"wrote {WB_CACHE}")
    return cache


def fetch_oec(isos: list[str]) -> dict:
    cache: dict[str, Any] = {"fetchedAt": time.strftime("%Y-%m-%d"), "year": BACI_YEAR, "countries": {}}
    for iso in isos:
        if iso == "ESH":
            cache["countries"][iso] = {"export": [], "import": [], "note": "нет сопоставимого BACI профиля"}
            continue
        eid = oec_id(iso)
        print(f"OEC/BACI {iso} ({eid})…")
        exp_url = (
            "https://api-v2.oec.world/tesseract/data.jsonrecords?"
            + urllib.parse.urlencode(
                {
                    "cube": "trade_i_baci_a_92",
                    "drilldowns": "Importer Country,Year",
                    "measures": "Trade Value",
                    "Exporter Country": eid,
                    "Year": str(BACI_YEAR),
                    "limit": "300",
                }
            )
        )
        imp_url = (
            "https://api-v2.oec.world/tesseract/data.jsonrecords?"
            + urllib.parse.urlencode(
                {
                    "cube": "trade_i_baci_a_92",
                    "drilldowns": "Exporter Country,Year",
                    "measures": "Trade Value",
                    "Importer Country": eid,
                    "Year": str(BACI_YEAR),
                    "limit": "300",
                }
            )
        )
        try:
            exp = http_json(exp_url).get("data") or []
            time.sleep(0.2)
            imp = http_json(imp_url).get("data") or []
        except Exception as e:  # noqa: BLE001
            print(f"  skip {iso}: {e}")
            cache["countries"][iso] = {"export": [], "import": [], "error": str(e)}
            continue

        def top5(rows: list[dict], name_key: str) -> list[dict]:
            cleaned = [r for r in rows if r.get("Trade Value")]
            cleaned.sort(key=lambda r: -float(r["Trade Value"]))
            total = sum(float(r["Trade Value"]) for r in cleaned) or 1.0
            out = []
            for r in cleaned[:5]:
                v = float(r["Trade Value"])
                ru = partner_ru(r[name_key])
                out.append(
                    {
                        "name": ru,
                        "nameEn": r[name_key],
                        "iso3": iso3_for(r[name_key]) or iso3_for(ru),
                        "pct": round(100.0 * v / total, 1),
                        "valueUsd": fmt_usd(v),
                    }
                )
            return out

        cache["countries"][iso] = {
            "export": top5(exp, "Importer Country"),
            "import": top5(imp, "Exporter Country"),
            "exportTotalPartners": len(exp),
            "importTotalPartners": len(imp),
        }
        time.sleep(0.15)
    OEC_CACHE.write_text(json.dumps(cache, ensure_ascii=False, indent=2) + "\n")
    print(f"wrote {OEC_CACHE}")
    return cache


def latest(by_year: dict[str, float] | None) -> tuple[float | None, str | None]:
    if not by_year:
        return None, None
    y = max(by_year.keys(), key=lambda x: int(x))
    return by_year[y], y


def goods_from_wdi(wb_iso: dict[str, dict[str, float]], direction: str = "export") -> str | None:
    """Доли товарных групп по направлению. Импорт не повторяет экспортный ряд."""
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
        v, y = latest(wb_iso.get(code))
        if v is not None:
            bits.append(f"{label} {fmt_pct(v)} {tag} ({y})")
    return "; ".join(bits) if bits else None


def dedupe_cooperation(coop: list[dict], year_pref: str) -> list[dict]:
    """В одном годе и направлении страна один раз. Одинаковый ISO3 не занимает два места."""
    out: list[dict] = []
    seen: dict[str, int] = {}
    for p in coop:
        iso = p.get("iso3") or iso3_for(p.get("country"))
        if iso:
            p["iso3"] = iso
        kind = p.get("kind")
        if kind == "defense" or not iso:
            out.append(p)
            continue
        prev_i = seen.get(iso)
        if prev_i is None:
            seen[iso] = len(out)
            out.append(p)
            continue
        prev = out[prev_i]
        prev_year = str(prev.get("year") or "")
        year = str(p.get("year") or "")
        if year == year_pref and prev_year != year_pref:
            out[prev_i] = p
        elif year == prev_year and len(p.get("country") or "") > len(prev.get("country") or ""):
            out[prev_i] = p
    for i, p in enumerate(out, 1):
        p["rank"] = i
    return out


def enrich_trade_energy(c: dict, wb: dict, oec: dict) -> None:
    iso = c["iso3"]
    ind = {code: (wb.get("indicators", {}).get(code, {}) or {}).get(iso, {}) for code in WDI}
    partners = (oec.get("countries") or {}).get(iso) or {}

    # Economy facts from trade volumes / balance
    incoming_econ = []
    exp_s, exp_y = series_text(ind.get("NE.EXP.GNFS.CD") or {})
    imp_s, imp_y = series_text(ind.get("NE.IMP.GNFS.CD") or {})
    if exp_s:
        incoming_econ.append(fact("Экспорт товаров и услуг", exp_s, exp_y, "World Bank WDI", WDI["NE.EXP.GNFS.CD"][1]))
    if imp_s:
        incoming_econ.append(fact("Импорт товаров и услуг", imp_s, imp_y, "World Bank WDI", WDI["NE.IMP.GNFS.CD"][1]))
    mx, my = latest(ind.get("TX.VAL.MRCH.CD.WT"))
    mi, miy = latest(ind.get("TM.VAL.MRCH.CD.WT"))
    if mx is not None and mi is not None and my == miy:
        bal = mx - mi
        incoming_econ.append(
            fact(
                "Товарный торговый баланс",
                f"{fmt_usd(bal)} (эксп. {fmt_usd(mx)} − имп. {fmt_usd(mi)})",
                my or "",
                "World Bank WITS/Comtrade mirror",
                WDI["TX.VAL.MRCH.CD.WT"][1],
            )
        )
    for code in ("TX.VAL.FUEL.ZS.UN", "TM.VAL.FUEL.ZS.UN", "TX.VAL.FOOD.ZS.UN", "TM.VAL.FOOD.ZS.UN", "TX.VAL.MMTL.ZS.UN"):
        s, y = series_text(ind.get(code) or {}, code=code)
        if s:
            incoming_econ.append(fact(WDI[code][0], s, y, "World Bank / UN Comtrade mirror", WDI[code][1]))
    c["economy"] = merge_facts(c.get("economy"), incoming_econ)

    # Trade rows with partner shares
    exp_shares = partners.get("export") or []
    imp_shares = partners.get("import") or []
    goods_by_role = {
        "export": goods_from_wdi(ind, "export"),
        "import": goods_from_wdi(ind, "import"),
    }
    trade_rows = list(c.get("trade") or [])

    def tagged_shares(shares: list[dict]) -> list[dict]:
        out = []
        for s in shares:
            item = {"name": s["name"], "pct": s["pct"], "valueUsd": s.get("valueUsd")}
            iso = s.get("iso3") or iso3_for(s.get("name")) or iso3_for(s.get("nameEn"))
            if iso:
                item["iso3"] = iso
            out.append({k: v for k, v in item.items() if v is not None})
        return out

    def upsert_trade(role: str, shares: list[dict]) -> None:
        goods = goods_by_role.get(role)
        partner_str = (
            "; ".join(f"{s['name']} {s['pct']}%" for s in shares)
            if shares
            else None
        )
        idx = next((i for i, r in enumerate(trade_rows) if r.get("role") == role), None)
        thin = False
        if idx is not None:
            cur = trade_rows[idx]
            p = (cur.get("partners") or "").lower()
            thin = (
                "с оговоркой" in p
                or "см. energy" in p
                or "нет данных" in p
                or not cur.get("partners")
                or "этап 2" in (cur.get("note") or "").lower()
            )
        payload = {
            "role": role,
            "year": str(BACI_YEAR) if shares else (trade_rows[idx].get("year") if idx is not None else None),
            "asOf": str(BACI_YEAR) if shares else None,
            "partners": partner_str
            or (trade_rows[idx].get("partners") if idx is not None else "нет сопоставимых данных о партнёрах"),
            "goods": goods
            or (trade_rows[idx].get("goods") if idx is not None else None),
            "note": BACI_NOTE if shares else (trade_rows[idx].get("note") if idx is not None else "BACI/WITS недоступны"),
            "sourceUrl": OEC_SRC if shares else None,
            "partnerShares": tagged_shares(shares) if shares else None,
        }
        # Drop Nones
        payload = {k: v for k, v in payload.items() if v is not None}
        if idx is None:
            trade_rows.append(payload)
        elif thin or shares:
            # Preserve rich COD-style narrative partners if already dense AND no shares requested overwrite
            cur = trade_rows[idx]
            rich = (
                c.get("dataLevel") == "rich"
                and cur.get("partners")
                and "%" in (cur.get("partners") or "")
                and len(cur.get("partners") or "") > 40
            )
            if rich and not thin:
                # keep narrative; attach shares/source if missing
                if shares and not cur.get("partnerShares"):
                    cur["partnerShares"] = payload.get("partnerShares")
                    cur["sourceUrl"] = cur.get("sourceUrl") or OEC_SRC
                    cur["asOf"] = cur.get("asOf") or str(BACI_YEAR)
                elif cur.get("partnerShares"):
                    for s in cur["partnerShares"]:
                        if not s.get("iso3"):
                            iso = iso3_for(s.get("name"))
                            if iso:
                                s["iso3"] = iso
                if goods and (
                    not cur.get("goods")
                    or (role == "import" and "эксп." in (cur.get("goods") or ""))
                ):
                    cur["goods"] = goods
                trade_rows[idx] = cur
            else:
                # Не оставлять экспортные доли в строке импорта.
                if (
                    role == "import"
                    and "эксп." in (cur.get("goods") or "")
                    and not payload.get("goods")
                ):
                    payload.pop("goods", None)
                elif cur.get("goods") and not payload.get("goods"):
                    payload["goods"] = cur["goods"]
                if cur.get("note") and "BACI" not in payload.get("note", ""):
                    payload["note"] = f"{payload.get('note', '')}; {cur['note']}".strip("; ")
                trade_rows[idx] = payload

    upsert_trade("export", exp_shares)
    upsert_trade("import", imp_shares)
    c["trade"] = trade_rows

    # Update cooperationTop5 trade legs with BACI values where empty
    coop = list(c.get("cooperationTop5") or [])
    for i, share in enumerate(exp_shares[:5]):
        # find matching or fill empty trade slots
        match = next((p for p in coop if p.get("country") == share["name"] and p.get("kind") in ("trade", "both")), None)
        if match:
            if not match.get("exportValue") or match.get("exportValue") in (None, "нет данных"):
                match["exportValue"] = share.get("valueUsd")
            match["year"] = match.get("year") or str(BACI_YEAR)
            match["source"] = match.get("source") or "BACI/OEC"
            if match.get("confidence") == "none":
                match["confidence"] = "medium"
        else:
            # replace placeholder «нет данных» trade entries
            slot = next(
                (
                    p
                    for p in coop
                    if p.get("kind") in ("trade", "both")
                    and (
                        (p.get("tradeGoods") or "").startswith("нет данных")
                        or (p.get("country") or "") in ("—", "нет данных")
                        or p.get("confidence") == "none"
                    )
                ),
                None,
            )
            if slot:
                slot["country"] = share["name"]
                slot["exportValue"] = share.get("valueUsd")
                slot["year"] = str(BACI_YEAR)
                slot["kind"] = "trade"
                slot["confidence"] = "medium"
                slot["source"] = "BACI/OEC"
                slot["tradeGoods"] = goods_by_role.get("export") or slot.get("tradeGoods")
                slot_iso = iso3_for(share.get("name")) or iso3_for(share.get("nameEn"))
                if slot_iso:
                    slot["iso3"] = slot_iso
    c["cooperationTop5"] = dedupe_cooperation(coop, str(BACI_YEAR))

    # Energy facts: electrification series, rural, rents
    energy = c.setdefault("energy", {})
    e_facts = []
    for code in ("EG.ELC.ACCS.ZS", "EG.ELC.ACCS.RU.ZS", "NY.GDP.PETR.RT.ZS", "EG.FEC.RNEW.ZS", "TX.VAL.FUEL.ZS.UN", "TM.VAL.FUEL.ZS.UN"):
        s, y = series_text(ind.get(code) or {}, code=code)
        if s:
            e_facts.append(fact(WDI[code][0], s, y, "World Bank WDI", WDI[code][1]))
    energy["facts"] = merge_facts(energy.get("facts"), e_facts)
    # strengthen exportShare if thin
    fuel_exp, fy = latest(ind.get("TX.VAL.FUEL.ZS.UN"))
    fuel_imp, fiy = latest(ind.get("TM.VAL.FUEL.ZS.UN"))
    metals, my2 = latest(ind.get("TX.VAL.MMTL.ZS.UN"))
    bits = []
    if fuel_exp is not None:
        bits.append(f"топливо в экспорте {fmt_pct(fuel_exp)} ({fy})")
    if metals is not None:
        bits.append(f"руды/металлы в экспорте {fmt_pct(metals)} ({my2})")
    if fuel_imp is not None:
        bits.append(f"топливо в импорте {fmt_pct(fuel_imp)} ({fiy})")
    if bits:
        cur = energy.get("exportShare") or ""
        if not cur or "нет данных" in cur.lower() or len(cur) < 20:
            energy["exportShare"] = "; ".join(bits) + " · WDI/Comtrade mirror"
        elif "WDI" not in cur and fuel_exp is not None:
            energy["exportShare"] = cur
    # electricity series note
    elec_s, elec_y = series_text(ind.get("EG.ELC.ACCS.ZS") or {})
    if elec_s:
        cur_e = energy.get("electricity") or ""
        if not cur_e or "нет данных" in cur_e.lower():
            energy["electricity"] = f"доступ к электроэнергии {elec_s} ({elec_y}, WDI)"
    srcs = list(energy.get("sources") or [])
    for s in ("World Bank WDI", "BACI/OEC", "UN Comtrade mirror"):
        if s not in srcs:
            srcs.append(s)
    energy["sources"] = srcs


def agro_narrative(iso: str, name_ru: str, ind: dict) -> dict:
    """Build agro profile from WDI + curated crop notes (qualitative, sourced)."""
    # Curated primary crops / food trade character (open knowledge; no fake %)
    CROPS = {
        "COD": ("кассава, кукуруза, кофе, какао, пальмовое масло; каучук", "кофе/какао — нишевый экспорт; основная масса — subsistence", "сильная зависимость от импорта продовольствия и топлива для городов", "низкое внесение удобрений; логистика востока рвётся конфликтом", "конфликт на востоке, порча дорог, ценовые шоки импорта"),
        "NGA": ("ямс, кассава, кукуруза, сорго, рис, какао, маслосемена", "какао/кунжут/креветки — часть несырьевого экспорта", "крупный импортёр пшеницы/риса", "удобрения — критичный импортный вход (газ→мочевина локально растёт)", "бандитские нападения на фермы на севере; климат Sahel"),
        "EGY": ("пшеница, кукуруза, рис, хлопок, цитрусовые, овощи", "цитрус/картофель/текстиль — валютный agro-export", "крупнейший импортёр пшеницы в регионе", "удобрения — производство + экспорт мочевины", "зависимость от импорта зерна; Nile water stress"),
        "ZAF": ("кукуруза, цитрус, виноград, яблоки, сахарный тростник, вино", "сильный экспорт фруктов/вина в ЕС/Азию", "импорт пшеницы/риса по потребности", "зрелый рынок удобрений", "логистика портов/ж-д Transnet; засухи Western Cape"),
        "ETH": ("кофе, кунжут, цветы (срезанные), теф, пшеница", "кофе — №1 agro-export", "импорт пшеницы/масла", "удобрения через госзакупки/субсидии", "валютный дефицит; конфликтные зоны; засухи"),
        "KEN": ("чай, цветы, кофе, овощи (французская фасоль)", "цветы/чай — авиаэкспорт в ЕС", "импорт пшеницы/риса/пальмового масла", "удобрения импортные", "валюта/логистика аэропорта Найроби; засухи ASAL"),
        "CIV": ("какао, кешью, каучук, пальмовое масло, кофе", "какао — мировой лидер по объёму", "импорт риса/пшеницы", "удобрения под какао/каучук", "цена какао; smuggling; климат"),
        "GHA": ("какао, ямс, кассава, маслосемена", "какао — ключевой agro-export", "импорт риса/птицы", "удобрения импорт", "galamsey (нелегальная добыча) бьёт по земле/воде"),
        "DZA": ("зерновые, финики, овощи; ограниченные осадки", "финики/некоторый horticulture", "крупный импортёр зерна", "удобрения — есть азотные мощности", "зависимость от импорта зерна; водный стресс"),
        "MAR": ("цитрус, томаты, ягоды, оливы, зерновые", "сильный horticulture-экспорт в ЕС", "импорт зерновых в засушливые годы", "OCP — мировой игрок по фосфатам/удобрениям", "засухи; EU SPS стандарты"),
        "TUN": ("оливы/оливковое масло, финики, цитрус", "оливковое масло — якорь экспорта", "импорт зерновых", "удобрения локально/импорт", "водный стресс; политическая волатильность"),
        "SEN": ("арахис, рис, лук, horticulture", "арахис/рыбные продукты", "импорт риса", "удобрения импорт", "климат Sahel; давление на рыболовство"),
        "TZA": ("кофе, чай, кешью, табак, гвоздика (Занзибар)", "кешью/кофе/гвоздика", "импорт пшеницы/пальмового масла", "удобрения импорт", "портовая логистика Дар-эс-Салам; погода"),
        "UGA": ("кофе, чай, рыба, цветы, кукуруза", "кофе — ключевой agro-export", "импорт пшеницы/пальмового масла", "удобрения импорт", "логистика через Кению; валюта"),
        "MOZ": ("кешью, сахар, табак, хлопок, чай", "кешью/сахар", "импорт продовольствия в городах", "удобрения импорт", "циклоны; безопасность Cabo Delgado"),
        "ZMB": ("кукуруза, соя, табак, сахар", "кукуруза — региональный экспорт в хорошие годы", "импорт удобрений/пшеницы", "удобрения критичны для maize belt", "засухи El Niño; энергодефицит бьёт по ирригации/холоду"),
        "ZWE": ("табак, сахар, хлопок, чай, horticulture", "табак/сахар — валюта", "импорт продовольствия при шоках", "удобрения импорт + дефицит валюты", "валютные ограничения; климат"),
        "AGO": ("кассава, кукуруза, кофе, бананы; потенциал огромен", "agro-export мал vs нефть", "высокий импорт продовольствия", "удобрения импорт", "голландская болезнь; логистика вне Луанды"),
        "SSD": ("сорго, кукуруза, скот — в основном subsistence", "formal agro-export почти нет", "гуманитарный импорт/закупки еды", "удобрения почти недоступны", "война, наводнения, инфляция"),
        "SDN": ("кунжут, хлопок, гуммиарабик, сорго", "кунжут/gum arabic — традиционный экспорт", "шоки импорта еды из-за войны", "удобрения нарушены войной", "война 2023–; разрушение цепочек"),
        "LBY": ("оливы, финики, цитрус — ограничено водой", "agro-export мал vs нефть", "высокий импорт продовольствия", "удобрения импорт", "фрагментация власти; вода"),
        "ESH": ("оазисное/прибрежное рыболовство; земледелие крайне ограничено", "фосфаты/рыба важнее классического АПК", "продовольствие в основном ввозится", "удобрения не релевантны locally", "суверенитет/доступ к ресурсам; аридность"),
    }
    default = (
        "смешанное натуральное и товарное с/х (культуры по зоне)",
        "agro-export — см. долю продовольствия в экспорте (WDI)",
        "продовольственный импорт — см. долю в импорте (WDI)",
        "удобрения: см. кг/га пашни (WDI), где есть ряд",
        "климат, цены на удобрения/топливо, логистика до порта",
    )
    crops, food_ex, food_im, fert, risks = CROPS.get(iso, default)

    facts = []
    for code in ("NV.AGR.TOTL.ZS", "AG.LND.AGRI.ZS", "AG.LND.ARBL.ZS", "AG.CON.FERT.ZS", "SN.ITK.DEFC.ZS", "TX.VAL.FOOD.ZS.UN", "TM.VAL.FOOD.ZS.UN"):
        s, y = series_text(ind.get(code) or {}, code=code)
        if s:
            facts.append(fact(WDI[code][0], s, y, "World Bank WDI", WDI[code][1], UNIT_LABEL.get(UNIT_KIND.get(code, ""))))

    fert_v, fert_y = latest(ind.get("AG.CON.FERT.ZS"))
    fert_txt = fert
    if fert_v is not None:
        fert_txt = f"{fert}; WDI: {fmt_num(fert_v)} кг/га пашни ({fert_y})"

    food_ex_v, food_ex_y = latest(ind.get("TX.VAL.FOOD.ZS.UN"))
    food_im_v, food_im_y = latest(ind.get("TM.VAL.FOOD.ZS.UN"))
    if food_ex_v is not None:
        food_ex = f"{food_ex}; доля в товарном экспорте {fmt_pct(food_ex_v)} ({food_ex_y}, WDI)"
    if food_im_v is not None:
        food_im = f"{food_im}; доля в товарном импорте {fmt_pct(food_im_v)} ({food_im_y}, WDI)"

    agr_v, agr_y = latest(ind.get("NV.AGR.TOTL.ZS"))
    summary = f"АПК {name_ru}: {crops}."
    if agr_v is not None:
        summary += f" Доля с/х в ВВП {fmt_pct(agr_v)} ({agr_y}, WDI)."
    if iso == "ZMB":
        summary = "Кукуруза, соя, табак и сахар."
        if agr_v is not None:
            summary += (
                f" В {agr_y} году доля сельского хозяйства в ВВП — {fmt_pct(agr_v).replace('.', ',')}."
            )
        food_ex = "Кукуруза уходит в регион в урожайные годы."
        if food_ex_v is not None:
            food_ex += (
                f" В {food_ex_y} году доля продовольствия в товарном экспорте — {fmt_pct(food_ex_v).replace('.', ',')}."
            )
        food_im = "Страна ввозит удобрения и пшеницу."
        if food_im_v is not None:
            food_im += (
                f" В {food_im_y} году доля продовольствия в товарном импорте — {fmt_pct(food_im_v).replace('.', ',')}."
            )
        fert_txt = "Для кукурузного пояса удобрения критичны."
        if fert_v is not None:
            fert_txt += (
                f" В {fert_y} году внесение — {fmt_num(fert_v).replace('.', ',')} кг на гектар пашни."
            )
        risks = "Засухи Эль-Ниньо. Нехватка электроэнергии бьёт по поливу и холоду."

    return {
        "summary": summary,
        "crops": crops,
        "foodExport": food_ex,
        "foodImport": food_im,
        "fertilizers": fert_txt,
        "risks": risks,
        "facts": facts,
        "confidence": "medium" if facts else "low",
        "sources": ["World Bank WDI", "FAO/WDI food trade mirrors", "открытые страновые обзоры"],
        "asOf": "2018–2024",
        "sourceUrl": "https://data.worldbank.org/",
        "note": "" if iso == "ZMB" else "Качественные культуры — открытый профиль; доли/кг — только WDI. Не выдумывать урожайность.",
    }


def logistics_profile(iso: str, name_ru: str, ind: dict) -> dict:
    """Curated logistics/corridors with WDI LPI/TEU where available."""
    WB_INFRA = "https://data.worldbank.org/"
    AFDB = "https://www.afdb.org/"
    EIA = "https://www.eia.gov/international/"
    # Each: ports, corridors, rail, bottlenecks, miningOilLink, summary hint
    L: dict[str, dict] = {
        "COD": {
            "summary": "ДРК — континентальная логистика: медь/кобальт уходят через Замбию–Дарбиан/Лобито и через восток на Момбасу/Дар-эс-Салам; запад — Матади/Банана.",
            "ports": [
                {"name": "Матади / Банана", "kind": "port", "note": "морской выход через р. Конго; ограничения осадки/узкости", "sourceUrl": "https://www.acp.cd/"},
                {"name": "Дар-эс-Салам / Момбаса (транзит)", "kind": "port", "note": "восточный коридор для Kivu/Katanga реэкспорта", "sourceUrl": "https://www.ports.go.tz/"},
            ],
            "corridors": [
                {"name": "Lobito Corridor (Angola–DRC–Zambia)", "kind": "corridor", "note": "ж/д к порту Лобито для меди/кобальта", "sourceUrl": AFDB},
                {"name": "Northern / Central corridors", "kind": "corridor", "note": "через Восточную Африку к Индийскому океану", "sourceUrl": "https://www.ttcanc.org/"},
            ],
            "rail": [{"name": "SNCC / связки с Lobito и южным коридором", "kind": "rail", "note": "износ, безопасность, CAPEX"}],
            "bottlenecks": ["состояние дорог/ж/д на востоке", "таможня и non-tariff barriers на границах", "энергоснабжение рудников и складов"],
            "miningOilLink": "Медь/кобальт — главный грузопоток; нефть береговая мала. Экспорт критичен к коридорам Лобито/DAR/MSA.",
        },
        "AGO": {
            "summary": "Ангола: нефть — танкерный экспорт; руда/медь соседей — через Лобито; агро/потреб — порт Луанда.",
            "ports": [
                {"name": "Луанда", "kind": "port", "note": "главный коммерческий порт", "sourceUrl": "https://www.portoluanda.co.ao/"},
                {"name": "Лобито", "kind": "port", "note": "коридор меди/кобальта", "sourceUrl": AFDB},
                {"name": "Кабинда / нефтяные терминалы", "kind": "port", "note": "углеводороды", "sourceUrl": EIA},
            ],
            "corridors": [{"name": "Lobito Corridor", "kind": "corridor", "note": "ж/д Benguela к ДРК/Замбии", "sourceUrl": AFDB}],
            "rail": [{"name": "Caminho de Ferro de Benguela (CFB)", "kind": "rail", "note": "реабилитация под corridor traffic"}],
            "bottlenecks": ["зависимость от нефтяной выручки для CAPEX", "пропускная способность Лобито на росте mining"],
            "miningOilLink": "Нефть — танкерный экспорт; Лобито — mining gateway для региона.",
        },
        "ZAF": {
            "summary": "ЮАР — хаб портов и ж/д региона; Transnet rail/ports — системный bottleneck для угля, железа, хрома, контейнеров.",
            "ports": [
                {"name": "Дурбан", "kind": "port", "note": "крупнейший контейнерный", "sourceUrl": "https://www.transnet.net/"},
                {"name": "Ричардс-Бей", "kind": "port", "note": "уголь", "sourceUrl": "https://www.transnet.net/"},
                {"name": "Салданья / Кейптаун", "kind": "port", "note": "руда/контейнеры", "sourceUrl": "https://www.transnet.net/"},
            ],
            "corridors": [{"name": "North–South Corridor", "kind": "corridor", "note": "к Зимбабве/Замбии/ДРК", "sourceUrl": AFDB}],
            "rail": [{"name": "Transnet Freight Rail", "kind": "rail", "note": "износ, кражи кабеля, CAPEX-разрыв"}],
            "bottlenecks": ["надёжность Transnet", "энергодефицит Eskom бьёт по портам/ж-д", "заторы на границе Beitbridge"],
            "miningOilLink": "Уголь/железо/феррохром/PGM завязаны на ж/д+порты; импорт топлива через порты.",
        },
        "NGA": {
            "summary": "Нигерия: нефть/СПГ — терминалы дельты и Бонни; контейнеры — Лагос (Apapa/Tincan); узкость автодорог и портовые заторы.",
            "ports": [
                {"name": "Лагос (Apapa / Tin Can)", "kind": "port", "note": "контейнеры; хронические заторы", "sourceUrl": "https://nigerianports.gov.ng/"},
                {"name": "Бонни / нефтяные терминалы", "kind": "port", "note": "нефть и СПГ", "sourceUrl": EIA},
            ],
            "corridors": [{"name": "Lagos–Kano–Jibiya / ECOWAS roads", "kind": "corridor", "note": "север–юг и региональная торговля", "sourceUrl": AFDB}],
            "rail": [{"name": "Standard Gauge Lagos–Ibadan (+ планы на север)", "kind": "rail", "note": "частичная модернизация"}],
            "bottlenecks": ["Apapa gridlock", "безопасность на севере/в дельте", "валютные/таможенные трения"],
            "miningOilLink": "Нефть/конденсат/СПГ — основа экспорта; mining (олово/золото/известняк) вторичен по тоннажу.",
        },
        "EGY": {
            "summary": "Египет — Суэц + порты Средиземного/Красного моря; газ/нефть по трубопроводам и танкерам; зерно — импорт через порты.",
            "ports": [
                {"name": "Александрия / Эль-Дехейла", "kind": "port", "note": "зерно/контейнеры", "sourceUrl": WB_INFRA},
                {"name": "Порт-Саид / Суэц / Sokhna", "kind": "port", "note": "транзит Суэца + индустриальные зоны", "sourceUrl": "https://www.suezcanal.gov.eg/"},
            ],
            "corridors": [{"name": "Suez Canal", "kind": "corridor", "note": "глобальный морской транзит", "sourceUrl": "https://www.suezcanal.gov.eg/"}],
            "rail": [{"name": "Национальная ж/д + high-speed проекты", "kind": "rail", "note": "связь портов и дельты"}],
            "bottlenecks": ["заторы/осадка в пиковые сезоны", "энергобаланс для экспорта газа", "валюта для импорта зерна"],
            "miningOilLink": "Нефть/газ/СПГ и Суэцкие сборы; mining (фосфаты) — отдельно.",
        },
        "KEN": {
            "summary": "Кения — ворота Northern Corridor: порт Момбаса обслуживает Uganda/Rwanda/DRC/SSD.",
            "ports": [{"name": "Момбаса", "kind": "port", "note": "главный контейнерный/генгруз Восточной Африки", "sourceUrl": "https://www.kpa.co.ke/"}],
            "corridors": [{"name": "Northern Corridor (Mombasa–Kampala–Kigali–Goma)", "kind": "corridor", "note": "SGR + авто", "sourceUrl": "https://www.ttcanc.org/"}],
            "rail": [{"name": "SGR Mombasa–Nairobi (–Naivasha)", "kind": "rail", "note": "дальше на запад — авто/метр gauge gaps"}],
            "bottlenecks": ["last-mile после Naivasha", "NTB на границах", "стоимость логистики для landlocked соседей"],
            "miningOilLink": "Не нефтяной хаб; транзит топлива и mining-грузов соседей через Момбасу.",
        },
        "TZA": {
            "summary": "Танзания — Central Corridor: Дар-эс-Салам для Замбии/ДРК/Бурundi/Руанды; порт Багамойо в планах.",
            "ports": [{"name": "Дар-эс-Салам", "kind": "port", "note": "ключ central corridor", "sourceUrl": "https://www.ports.go.tz/"}],
            "corridors": [{"name": "Central Corridor", "kind": "corridor", "note": "DAR–Great Lakes", "sourceUrl": AFDB}],
            "rail": [{"name": "SGR/метр-gauge к Great Lakes + TAZARA", "kind": "rail", "note": "TAZARA связывает с Замбией"}],
            "bottlenecks": ["пропускная способность DAR", "состояние TAZARA", "конкуренция с Момбасой/Лобито"],
            "miningOilLink": "Транзит меди/кобальта ДРК/Замбии; собственный газ/СПГ (Lindi) — отдельный поток.",
        },
        "MOZ": {
            "summary": "Мозамбик: уголь Nacala/Beira; газ/СПГ Cabo Delgado; коридоры к Малави/Зимбабве/Замбии.",
            "ports": [
                {"name": "Накала", "kind": "port", "note": "уголь/контейнеры; Nacala Corridor", "sourceUrl": AFDB},
                {"name": "Бейра", "kind": "port", "note": "Zimbabwe/Zambia corridor", "sourceUrl": AFDB},
                {"name": "Пемба / СПГ площадки", "kind": "port", "note": "Area 1/4 LNG security-linked", "sourceUrl": EIA},
            ],
            "corridors": [
                {"name": "Nacala Corridor", "kind": "corridor", "note": "ж/д уголь Moatize–Nacala", "sourceUrl": AFDB},
                {"name": "Beira Corridor", "kind": "corridor", "note": "к Зимбабве/Замбии/Малави", "sourceUrl": AFDB},
            ],
            "rail": [{"name": "Nacala rail / CFM", "kind": "rail", "note": "уголь и генгруз"}],
            "bottlenecks": ["безопасность Cabo Delgado для СПГ", "циклоны", "состояние Beira corridor"],
            "miningOilLink": "Уголь Moatize + газ Rovuma — главные экспортные потоки.",
        },
        "DZA": {
            "summary": "Алжир: нефть/газ — трубопроводы в ЕС + СПГ-терминалы; руда/фосфаты — порты Средиземного моря.",
            "ports": [
                {"name": "Арзев / Скикда (СПГ/нефтехимия)", "kind": "port", "note": "углеводороды", "sourceUrl": EIA},
                {"name": "Алжир / Оран / Аннаба", "kind": "port", "note": "генгруз/руда", "sourceUrl": WB_INFRA},
            ],
            "corridors": [{"name": "Газопроводы Medgaz / Transmed / GALSI(планы)", "kind": "pipeline", "note": "экспорт газа в ЕС", "sourceUrl": EIA}],
            "rail": [{"name": "SNTF + mining spurs", "kind": "rail", "note": "связь шахт и портов"}],
            "bottlenecks": ["поддержание pipeline/LNG CAPEX", "логистика южных месторождений"],
            "miningOilLink": "Нефть/газ доминируют; mining (железо/фосфаты) — портовый экспорт.",
        },
        "MAR": {
            "summary": "Марокко: фосфаты OCP — порты Джорф-Ласфар/Касабланка; контейнеры Tanger Med — региональный хаб.",
            "ports": [
                {"name": "Tanger Med", "kind": "port", "note": "крупный контейнерный хаб Африки", "sourceUrl": "https://www.tangermed.ma/"},
                {"name": "Jorf Lasfar / Casablanca", "kind": "port", "note": "фосфаты/удобрения OCP", "sourceUrl": "https://www.ocpgroup.ma/"},
            ],
            "corridors": [{"name": "Atlantic–Europe short-sea + Африка–ЕС", "kind": "corridor", "note": "через Tanger Med", "sourceUrl": "https://www.tangermed.ma/"}],
            "rail": [{"name": "ONCF + phosphate lines", "kind": "rail", "note": "связка шахт OCP с портами"}],
            "bottlenecks": ["энергоёмкость OCP", "водный стресс для АПК-экспорта"],
            "miningOilLink": "Фосфаты/удобрения — якорный экспорт; нефть почти не добывается.",
        },
        "ZMB": {
            "summary": "Своего моря нет. Медь, топливо и удобрения идут через Дар-эс-Салам, Дурбан, Бейру и Лобито.",
            "ports": [{"name": "Транзитные: Дар-эс-Салам, Дурбан, Бейра, Лобито", "kind": "port", "note": "нет собственного моря", "sourceUrl": AFDB}],
            "corridors": [
                {"name": "Север–Юг, Дар-эс-Салам, Бейра и Лобито", "kind": "corridor", "note": "конкуренция маршрутов меди", "sourceUrl": AFDB},
            ],
            "rail": [{"name": "TAZARA и стыковки к ЮАР и Мозамбику", "kind": "rail", "note": "надёжность переменная"}],
            "bottlenecks": ["стоимость транзита", "энергодефицит (гидро/засухи)", "пограничные задержки"],
            "miningOilLink": "Медь и кобальт — почти весь экспорт. Топливо полностью ввозится.",
        },
        "SSD": {
            "summary": "Южный Судан: нефть — трубопровод через Судан к Порт-Судану; остальная логистика — авто/река, крайне хрупкая.",
            "ports": [{"name": "Port Sudan (транзит нефти)", "kind": "port", "note": "зависимость от Судана", "sourceUrl": EIA}],
            "corridors": [{"name": "Oil pipeline to Port Sudan", "kind": "pipeline", "note": "критическая артерия бюджета", "sourceUrl": EIA}],
            "rail": [{"name": "Практически отсутствует коммерческая сеть", "kind": "rail", "note": "нет данных о регулярных mining rail flows"}],
            "bottlenecks": ["политический риск транзита через SDN", "сезонная непроходимость дорог", "валюта/топливо"],
            "miningOilLink": "Нефть — единственный крупный экспортный поток.",
        },
        "ESH": {
            "summary": "Западная Сахара: логистика фосфатов Bou Craa (конвейер к Эль-Аюну) и рыболовство; правовой статус оспаривается.",
            "ports": [{"name": "Эль-Аюн / портовая инфраструктура атлантического побережья", "kind": "port", "note": "фосфаты/рыба; суверенитет — caveat", "sourceUrl": "https://wsrw.org/"}],
            "corridors": [{"name": "Bou Craa conveyor → coast", "kind": "corridor", "note": "ленточный транспорт фосфатов", "sourceUrl": "https://wsrw.org/"}],
            "rail": [{"name": "Нет сопоставимой национальной ж/д сети в открытых рядах", "kind": "rail"}],
            "bottlenecks": ["правовой/санкционный риск для покупателей", "аридность; зависимость от внешних поставок"],
            "miningOilLink": "Фосфаты Bou Craa — ключевой ресурсный поток; нефть не драйвер.",
        },
    }

    # Generic templates by geography for countries not listed
    GENERIC_COASTAL = {
        "summary": f"{name_ru}: приморская логистика — порт(ы) + авто/ж/д внутрь страны; детали см. факты TEU/LPI.",
        "ports": [{"name": "Национальный/главный морской порт", "kind": "port", "note": "см. контейнерооборот WDI при наличии", "sourceUrl": WB_INFRA}],
        "corridors": [{"name": "Региональные автокоридоры / ECOWAS–SADC–COMESA", "kind": "corridor", "note": "открытые AfDB/REC схемы", "sourceUrl": AFDB}],
        "rail": [{"name": "Национальная ж/д (если есть) / metre-gauge legacy", "kind": "rail", "note": "состояние часто ограничивает mining export"}],
        "bottlenecks": ["пропускная способность порта", "состояние дорог last-mile", "таможенные NTB"],
        "miningOilLink": "Связка mining/oil → порт: см. топливо/руды в экспорте (WDI) и energy-вкладку.",
    }
    GENERIC_LANDLOCKED = {
        "summary": f"{name_ru}: landlocked — зависимость от транзитных портов соседей и сухопутных коридоров.",
        "ports": [{"name": "Транзитные порты соседей", "kind": "port", "note": "нет собственного моря", "sourceUrl": AFDB}],
        "corridors": [{"name": "Международные авто/ж/д коридоры", "kind": "corridor", "note": "стоимость транзита критична", "sourceUrl": AFDB}],
        "rail": [{"name": "Участки международных линий / gaps", "kind": "rail"}],
        "bottlenecks": ["стоимость и сроки транзита", "пограничные задержки", "сезонная проходимость"],
        "miningOilLink": "Экспорт сырья и импорт топлива полностью завязаны на транзит.",
    }
    LANDLOCKED = {
        "BDI", "BFA", "BWA", "CAF", "ETH", "LSO", "MWI", "MLI", "NER", "RWA", "SWZ", "UGA", "ZMB", "ZWE", "SSD",
    }

    base = deepcopy(L.get(iso) or (GENERIC_LANDLOCKED if iso in LANDLOCKED else GENERIC_COASTAL))

    # Country-specific light fills for key hubs not in L
    EXTRA = {
        "GHA": ("Тема", "Аккра/Тема — какао/контейнеры; нефть FPSO — танкерный экспорт", [("Тема", "port", "главный контейнерный"), ("Такоради", "port", "запад/нефть-сервис")]),
        "CIV": ("Абиджан", "порт Абиджан — хаб франкоязычной Западной Африки; какао/каучук", [("Абиджан", "port", "контейнеры/какао")]),
        "SEN": ("Дакар", "порт Дакар — ворота Сахеля; нефть Sangomar — танкерный экспорт", [("Дакар", "port", "контейнеры/генгруз")]),
        "DJI": ("Джибути", "порты Джибути — логистические ворота Эфиопии", [("Doraleh / Djibouti Port", "port", "транзит ETH")]),
        "TCD": ("Чад", "landlocked; нефть — трубопровод Chad–Cameroon к Криби", [("Криби (транзит CMR)", "port", "нефть")]),
        "CMR": ("Дуала/Криби", "Дуала — генгруз; Криби — нефть Chad–Cameroon", [("Дуала", "port", "генгруз"), ("Криби", "port", "нефть")]),
        "GAB": ("Порт-Жантиль / Овендо", "нефть танкерный экспорт; марганец via Owendo/COMILOG", [("Овендо", "port", "марганец/генгруз"), ("Порт-Жантиль", "port", "нефть")]),
        "GNQ": ("Малабо / Пунта-Европа", "нефть/СПГ — оффшор и островные терминалы", [("Punta Europa", "port", "СПГ/нефть")]),
        "COG": ("Пуэнт-Нуар", "нефть + калий/железо проекты через атлантический порт", [("Пуэнт-Нуар", "port", "нефть/генгруз")]),
        "LBY": ("Рас-Лануф / Эс-Сидер / Триполи", "нефть — терминалы; безопасность фрагментирована", [("Эс-Сидер / Рас-Лануф", "port", "нефть")]),
        "TUN": ("Радес / Бизерта", "контейнеры/генгруз; газ/нефтепродукты", [("Радес", "port", "контейнеры")]),
        "NAM": ("Уолфиш-Бей / Людериц", "уран/алмазы/рыба; потенциальный green hydrogen export", [("Уолфиш-Бей", "port", "генгруз/mining")]),
        "BWA": ("landlocked", "транзит через Дурбан/Уолфиш; алмазы — авиа/охраняемые коридоры", []),
        "ETH": ("landlocked", "зависимость от Джибути; ж/д Addis–Djibouti", [("Джибути (транзит)", "port", "почти весь внешний trade")]),
        "RWA": ("landlocked", "Northern Corridor через Кению; Central через Танзанию", []),
        "UGA": ("landlocked", "Момбаса + нефтяной проект EACOP к Танге", [("Момбаса (транзит)", "port", "импорт/экспорт")]),
        "MRT": ("Нуадибу / Нуакшот", "руда SNIM — ж/д к Нуадибу; газ GTA — оффшор", [("Нуадибу", "port", "железная руда")]),
        "GIN": ("Конакри / Сангареди-вывоз", "бокситы — порты и specialized terminals", [("Конакри", "port", "бокситы/генгруз")]),
        "SLE": ("Фритаун", "рутил/бокситы/алмазы через порт Фритаун", [("Фритаун", "port", "mining/генгруз")]),
        "LBR": ("Монровия / Бьюканен", "руда/каучук", [("Монровия", "port", "генгруз")]),
        "MDG": ("Туамасина", "ваниль/гвоздика/никель через Toamasina", [("Туамасина", "port", "главный порт")]),
        "MUS": ("Порт-Луи", "контейнерный хаб/реэкспорт Индийского океана", [("Порт-Луи", "port", "контейнеры")]),
        "SYC": ("Виктория", "островная логистика; рыба/туризм", [("Виктория", "port", "рыба/генгруз")]),
        "CPV": ("Прая / Минделу", "островные порты; бункеровка/транзит", [("Прая", "port", "генгруз")]),
        "COM": ("Морони", "островной порт; импорт доминирует", [("Морони", "port", "импорт")]),
        "STP": ("Сан-Томе", "малый порт; нефтеразведка — оффшорный сюжет", [("Сан-Томе", "port", "генгруз")]),
        "SOM": ("Могадишо / Бербера", "Бербера — коридор к Эфиопии; безопасность", [("Бербера", "port", "транзит ETH"), ("Могадишо", "port", "столичный")]),
        "ERI": ("Массауа / Асэб", "потенциальный outlet для ETH; санкционно-политические оговорки", [("Массауа", "port", "Красное море")]),
        "SDN": ("Порт-Судан", "нефть/генгруз; война ломает коридоры", [("Порт-Судан", "port", "нефть/генгруз")]),
        "BEN": ("Котону", "транзит для Нигера/Буркина; коридор Котону–Ниамей", [("Котону", "port", "транзит Sahel")]),
        "TGO": ("Ломе", "контейнерный трансшипмент Западной Африки", [("Ломе", "port", "траншипмент")]),
        "GMB": ("Банжул", "речной/морской; реэкспорт", [("Банжул", "port", "генгруз")]),
        "GNB": ("Бисау", "орех кешью — главный экспортный поток", [("Бисау", "port", "кешью/генгруз")]),
        "CAF": ("landlocked", "транзит через Камерун (Дуала); хрупкие дороги", [("Дуала (транзит)", "port", "основной outlet")]),
        "MLI": ("landlocked", "коридоры Дакар–Бамако / Котону–Ниамей ветки; безопасность Sahel", []),
        "BFA": ("landlocked", "коридоры Ломе/Тема/Абиджан; золото — авиа/охрана", []),
        "NER": ("landlocked", "уран Arlit — длинный автокоридор; нефть через Бенин", [("Котону (транзит)", "port", "нефть/генгруз")]),
        "MWI": ("landlocked", "Nacala/Beira corridors", []),
        "LSO": ("landlocked", "через ЮАР (Дурбан); вода/текстиль", []),
        "SWZ": ("landlocked", "через ЮАР/Мозамбик; сахар", []),
        "ZWE": ("landlocked", "Beira/Durban corridors; литий/феррохром растут", []),
        "BDI": ("landlocked", "Central Corridor к Дар-эс-Салам", []),
    }
    # Apply EXTRA port overlays when not in detailed L
    extra = EXTRA.get(iso)
    if iso not in L and extra:
        _label, summary2, ports = extra
        if summary2:
            base["summary"] = f"{name_ru}: {summary2}."
        if ports:
            base["ports"] = [
                {"name": n, "kind": k, "note": note, "sourceUrl": WB_INFRA} for n, k, note in ports
            ]

    facts = []
    for code in ("IS.SHP.GOOD.TU", "LP.LPI.OVRL.XQ"):
        s, y = series_text(ind.get(code) or {}, code=code)
        if s:
            facts.append(
                fact(
                    WDI[code][0],
                    s,
                    y,
                    "World Bank WDI",
                    WDI[code][1],
                    UNIT_LABEL.get(UNIT_KIND.get(code, "")),
                )
            )

    return {
        "summary": base["summary"],
        "ports": base.get("ports") or [],
        "corridors": base.get("corridors") or [],
        "rail": base.get("rail") or [],
        "bottlenecks": base.get("bottlenecks") or [],
        "miningOilLink": base.get("miningOilLink") or "см. energy/trade",
        "facts": facts,
        "confidence": "medium",
        "sources": ["World Bank WDI (TEU/LPI)", "AfDB corridor notes", "EIA (oil/gas logistics)", "открытые портовые администрации"],
        "asOf": "2018–2024",
        "sourceUrl": WB_INFRA,
        "note": "" if iso == "ZMB" else "Качественные коридоры — открытые описания; TEU/LPI — только при наличии WDI. Без выдуманных мощностей.",
    }


def apply_all() -> None:
    countries = json.loads(COUNTRIES_PATH.read_text())
    wb = json.loads(WB_CACHE.read_text()) if WB_CACHE.exists() else {"indicators": {}}
    oec = json.loads(OEC_CACHE.read_text()) if OEC_CACHE.exists() else {"countries": {}}

    for c in countries:
        iso = c["iso3"]
        ind = {code: (wb.get("indicators", {}).get(code, {}) or {}).get(iso, {}) for code in WDI}
        enrich_trade_energy(c, wb, oec)
        c["agriculture"] = agro_narrative(iso, c.get("nameRu") or iso, ind)
        c["logistics"] = logistics_profile(iso, c.get("nameRu") or iso, ind)
        # bump dataLevel if was minimal and now has substance (keep ESH partial)
        if c.get("dataLevel") == "minimal" and c.get("agriculture") and c.get("logistics"):
            c["dataLevel"] = "partial"
        # sources list
        srcs = list(c.get("sources") or [])
        for s in ("World Bank WDI", "BACI/OEC (CEPII)", "AfDB corridors"):
            if s not in srcs:
                srcs.append(s)
        c["sources"] = srcs

    COUNTRIES_PATH.write_text(json.dumps(countries, ensure_ascii=False, indent=2) + "\n")
    print(f"updated {COUNTRIES_PATH} ({len(countries)} countries)")


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--fetch", action="store_true")
    ap.add_argument("--apply", action="store_true")
    args = ap.parse_args()
    if not args.fetch and not args.apply:
        ap.error("specify --fetch and/or --apply")
    countries = json.loads(COUNTRIES_PATH.read_text())
    isos = [c["iso3"] for c in countries]
    if args.fetch:
        fetch_wb(isos)
        fetch_oec(isos)
    if args.apply:
        if not WB_CACHE.exists() or not OEC_CACHE.exists():
            raise SystemExit("missing caches — run with --fetch first")
        apply_all()


if __name__ == "__main__":
    main()

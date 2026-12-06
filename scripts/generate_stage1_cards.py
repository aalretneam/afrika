#!/usr/bin/env python3
"""Generate / merge Stage-1 energy country cards into countries.json.

Usage:
  python3 scripts/generate_stage1_cards.py --batch priority
  python3 scripts/generate_stage1_cards.py --batch rest
  python3 scripts/generate_stage1_cards.py --batch enrich
  python3 scripts/generate_stage1_cards.py --batch all
"""
from __future__ import annotations

import argparse
import json
import re
from copy import deepcopy
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
COUNTRIES = ROOT / "src/data/countries.json"
WB_PATH = Path(__file__).resolve().parent / "wb_africa.json"

WB_URL = {
    "EG.ELC.ACCS.ZS": "https://data.worldbank.org/indicator/EG.ELC.ACCS.ZS",
    "MS.MIL.XPND.CD": "https://data.worldbank.org/indicator/MS.MIL.XPND.CD",
    "TM.VAL.FUEL.ZS.UN": "https://data.worldbank.org/indicator/TM.VAL.FUEL.ZS.UN",
    "EG.FEC.RNEW.ZS": "https://data.worldbank.org/indicator/EG.FEC.RNEW.ZS",
    "NY.GDP.PETR.RT.ZS": "https://data.worldbank.org/indicator/NY.GDP.PETR.RT.ZS",
}

# iso3 -> (isoNumeric, nameRu, nameEn)
META = {
    "DZA": ("012", "Алжир", "Algeria"),
    "AGO": ("024", "Ангола", "Angola"),
    "BWA": ("072", "Ботсвана", "Botswana"),
    "BDI": ("108", "Бурунди", "Burundi"),
    "CMR": ("120", "Камерун", "Cameroon"),
    "CPV": ("132", "Кабо-Верде", "Cabo Verde"),
    "CAF": ("140", "ЦАР", "Central African Republic"),
    "TCD": ("148", "Чад", "Chad"),
    "COM": ("174", "Коморы", "Comoros"),
    "COG": ("178", "Респ. Конго", "Republic of the Congo"),
    "COD": ("180", "ДР Конго", "DR Congo"),
    "BEN": ("204", "Бенин", "Benin"),
    "GNQ": ("226", "Экватор. Гвинея", "Equatorial Guinea"),
    "ETH": ("231", "Эфиопия", "Ethiopia"),
    "ERI": ("232", "Эритрея", "Eritrea"),
    "DJI": ("262", "Джибути", "Djibouti"),
    "GAB": ("266", "Габон", "Gabon"),
    "GMB": ("270", "Гамбия", "Gambia"),
    "GHA": ("288", "Гана", "Ghana"),
    "GIN": ("324", "Гвинея", "Guinea"),
    "CIV": ("384", "Кот-д’Ивуар", "Côte d'Ivoire"),
    "KEN": ("404", "Кения", "Kenya"),
    "LSO": ("426", "Лесото", "Lesotho"),
    "LBR": ("430", "Либерия", "Liberia"),
    "LBY": ("434", "Ливия", "Libya"),
    "MDG": ("450", "Мадагаскар", "Madagascar"),
    "MWI": ("454", "Малави", "Malawi"),
    "MLI": ("466", "Мали", "Mali"),
    "MRT": ("478", "Мавритания", "Mauritania"),
    "MUS": ("480", "Маврикий", "Mauritius"),
    "MAR": ("504", "Марокко", "Morocco"),
    "MOZ": ("508", "Мозамбик", "Mozambique"),
    "NAM": ("516", "Намибия", "Namibia"),
    "NER": ("562", "Нигер", "Niger"),
    "NGA": ("566", "Нигерия", "Nigeria"),
    "GNB": ("624", "Гвинея-Бисау", "Guinea-Bissau"),
    "RWA": ("646", "Руанда", "Rwanda"),
    "STP": ("678", "Сан-Томе и Принсипи", "São Tomé and Príncipe"),
    "SEN": ("686", "Сенегал", "Senegal"),
    "SYC": ("690", "Сейшелы", "Seychelles"),
    "SLE": ("694", "Сьерра-Леоне", "Sierra Leone"),
    "SOM": ("706", "Сомали", "Somalia"),
    "ZAF": ("710", "ЮАР", "South Africa"),
    "ZWE": ("716", "Зимбабве", "Zimbabwe"),
    "SSD": ("728", "Южный Судан", "South Sudan"),
    "SDN": ("729", "Судан", "Sudan"),
    "ESH": ("732", "Зап. Сахара", "Western Sahara"),
    "SWZ": ("748", "Эсватини", "Eswatini"),
    "TGO": ("768", "Того", "Togo"),
    "TUN": ("788", "Тунис", "Tunisia"),
    "UGA": ("800", "Уганда", "Uganda"),
    "EGY": ("818", "Египет", "Egypt"),
    "TZA": ("834", "Танзания", "Tanzania"),
    "BFA": ("854", "Буркина-Фасо", "Burkina Faso"),
    "ZMB": ("894", "Замбия", "Zambia"),
}

PRIORITY = ["LBY", "GHA", "GAB", "MOZ", "SEN", "TCD", "NAM", "GNQ", "CMR", "CIV", "TUN", "MRT"]
REST = [
    "BWA", "CPV", "COM", "BEN", "ERI", "DJI", "GMB", "GIN", "LSO", "LBR",
    "MDG", "MLI", "MUS", "NER", "GNB", "STP", "SYC", "SLE", "SOM", "ESH",
    "SWZ", "TGO", "BFA",
]
ENRICH = ["CAF", "SDN", "COG", "MWI", "ZMB", "ZWE", "BDI", "SSD", "MAR", "ETH",
          "KEN", "TZA", "UGA", "RWA", "DZA", "EGY", "NGA", "AGO", "ZAF", "COD"]


def wb():
    return json.loads(WB_PATH.read_text())


def fmt_pct(v: float) -> str:
    if abs(v - round(v)) < 0.05:
        return f"{round(v)}%"
    return f"{v:.1f}%".replace(".", ",")


def fmt_milex(usd: float) -> tuple[float, str]:
    m = usd / 1e6
    if m >= 1000:
        return round(m), f"≈${m/1000:.1f} млрд".replace(".", ",")
    return round(m), f"≈${round(m)} млн"


def wb_facts(iso: str, data: dict) -> list[dict]:
    d = data.get(iso, {})
    facts = []
    if "EG.ELC.ACCS.ZS" in d:
        x = d["EG.ELC.ACCS.ZS"]
        facts.append({
            "label": "Доступ к электроэнергии",
            "value": fmt_pct(x["value"]),
            "year": str(x["year"]),
            "asOf": str(x["year"]),
            "note": "World Bank WDI",
            "sourceUrl": WB_URL["EG.ELC.ACCS.ZS"],
        })
    if "TM.VAL.FUEL.ZS.UN" in d:
        x = d["TM.VAL.FUEL.ZS.UN"]
        facts.append({
            "label": "Топливо в товарном импорте",
            "value": fmt_pct(x["value"]),
            "year": str(x["year"]),
            "asOf": str(x["year"]),
            "note": "World Bank / UN Comtrade mirror",
            "sourceUrl": WB_URL["TM.VAL.FUEL.ZS.UN"],
        })
    if "EG.FEC.RNEW.ZS" in d:
        x = d["EG.FEC.RNEW.ZS"]
        facts.append({
            "label": "ВИЭ в конечном энергопотреблении",
            "value": fmt_pct(x["value"]),
            "year": str(x["year"]),
            "asOf": str(x["year"]),
            "note": "World Bank (доля часто включает биомассу)",
            "sourceUrl": WB_URL["EG.FEC.RNEW.ZS"],
        })
    if "NY.GDP.PETR.RT.ZS" in d and d["NY.GDP.PETR.RT.ZS"]["value"] and d["NY.GDP.PETR.RT.ZS"]["value"] > 0.05:
        x = d["NY.GDP.PETR.RT.ZS"]
        facts.append({
            "label": "Нефтяная рента / ВВП",
            "value": fmt_pct(x["value"]),
            "year": str(x["year"]),
            "asOf": str(x["year"]),
            "note": "World Bank",
            "sourceUrl": WB_URL["NY.GDP.PETR.RT.ZS"],
        })
    return facts


def defense_from_wb(iso: str, data: dict) -> list[dict]:
    d = data.get(iso, {})
    if "MS.MIL.XPND.CD" not in d:
        return [
            {"year": y, "usdMillion": None, "note": "Нет открытой SIPRI/WDI цифры в наборе"}
            for y in (2022, 2023, 2024, 2025)
        ]
    x = d["MS.MIL.XPND.CD"]
    m, label = fmt_milex(x["value"])
    rows = []
    for y in (2022, 2023, 2024, 2025):
        if y == x["year"]:
            rows.append({
                "year": y,
                "usdMillion": m,
                "note": f"SIPRI via WDI; {label}",
            })
        else:
            rows.append({"year": y, "usdMillion": None, "note": "Нет данных в срезе набора"})
    return rows


def empty_coop() -> list[dict]:
    return [
        {
            "rank": i,
            "country": "—",
            "kind": "trade",
            "exportValue": "нет данных",
            "importValue": "нет данных",
            "turnover": "нет данных",
            "tradeGoods": "нет данных",
            "militaryProducts": "нет данных",
            "confidence": "none",
        }
        for i in range(1, 6)
    ]


def base_card(iso: str, *, summary: str, data_level: str, energy: dict,
              economy: list | None = None, trade: list | None = None,
              interesting: list | None = None, sources: list | None = None,
              coop: list | None = None, neighbor: bool = False,
              caveats: list | None = None, data: dict | None = None) -> dict:
    num, name_ru, name_en = META[iso]
    data = data or wb()
    milex_facts = []
    if "MS.MIL.XPND.CD" in data.get(iso, {}):
        x = data[iso]["MS.MIL.XPND.CD"]
        _, label = fmt_milex(x["value"])
        milex_facts.append({
            "label": "Военные расходы (SIPRI/WDI)",
            "value": label,
            "year": str(x["year"]),
            "asOf": str(x["year"]),
            "note": "текущие USD; не ВТС-глубина",
            "sourceUrl": WB_URL["MS.MIL.XPND.CD"],
        })

    e_facts = list(energy.get("facts") or [])
    # append WB facts if not already present by label
    have = {f["label"] for f in e_facts}
    for f in wb_facts(iso, data) + milex_facts:
        if f["label"] not in have:
            e_facts.append(f)
            have.add(f["label"])
    energy = {**energy, "facts": e_facts}
    if "sources" not in energy:
        energy["sources"] = []

    card = {
        "iso3": iso,
        "isoNumeric": num,
        "nameRu": name_ru,
        "nameEn": name_en,
        "dataLevel": data_level,
        "summary": summary,
        "defenseBudget": defense_from_wb(iso, data),
        "suppliers": [{"country": "—", "items": "Нет данных в наборе (этап 1 — энергия)", "confidence": "none"}],
        "products": ["Нет данных по номенклатуре ВВТ в наборе"],
        "economy": economy or [{"label": "Профиль", "value": summary[:120], "asOf": "2024–2026"}],
        "trade": trade or [{"role": "export", "partners": "Состав партнёров — с оговоркой; см. energy.exportShare", "note": "Детальный WITS top‑5 — этап 2/торговля"}],
        "decisionMakers": [{"name": "—", "role": "ВТС-ЛПР не собраны на этапе 1", "confidence": "none"}],
        "agreements": [{"title": "Соглашения ВТС", "status": "Нет данных в наборе", "confidence": "none"}],
        "sources": sources or ["World Bank WDI", "открытые отраслевые обзоры"],
        "cooperationTop5": coop or empty_coop(),
        "energy": energy,
        "interestingFacts": interesting or [],
    }
    if neighbor:
        card["neighbor"] = True
    if caveats:
        card["caveats"] = caveats
    return card


# --- Curated energy profiles -------------------------------------------------

CURATED = {}


def _reg(iso: str, **kwargs):
    CURATED[iso] = kwargs


_reg(
    "LBY",
    summary="Один из крупнейших нефтепроизводителей Африки. Бюджет и экспорт почти целиком от сырой нефти; добыча волатильна из‑за блокад и раскола институтов. Промышленный газ вторичен vs нефть.",
    data_level="rich",
    energy={
        "summary": "Нефтяная экономика OPEC: добыча порядка миллиона баррелей в сутки при доказанных запасах мирового класса. Ключевые риски — принудительные остановки терминалов/полей и фрагментация контроля NOC. Электросеть и доступ к свету заметно ниже потенциала экспортёра.",
        "oilProduction": "~1,16 млн барр./сут. (2024, EIA Country Analysis). Исторически выше при стабильности; фактический поток сильно зависит от блокад.",
        "gasProduction": "Попутный и свободный газ есть, но профиль страны — нефтяной экспортёр; точные bcm в срезе набора — с оговоркой (EIA).",
        "reserves": "Доказанные запасы нефти порядка ~48 млрд барр. (открытые сводки EIA/OPEC) — одни из крупнейших в Африке.",
        "exploration": "Зрелый бассейн Сирт / морской шельф; новые крупные FID ограничены политическим риском. Качественно.",
        "exportShare": "Нефть доминирует в экспорте и фиске. Топливо в товарном импорте относительно умеренно для нефтестраны (см. факты).",
        "minerals": "Не драйвер vs нефть.",
        "electricity": "Доступ к электроэнергии ~77% населения (2024, WDI) — ниже ожиданий для крупного экспортёра; сеть и генерация страдают от конфликта/недоинвестирования.",
        "infrastructure": "Экспортные терминалы Средиземноморья (рас и др.); НПЗ и внутренний рынок топлива — узкое место; NOC — центральный оператор потоков.",
        "buyers": [
            {"name": "Италия / Южная Европа", "role": "исторический рынок ливийской нефти", "confidence": "high", "note": "EIA / торговая статистика", "asOf": "2024"},
            {"name": "Азия / прочие", "role": "спот и контракты", "confidence": "medium"},
        ],
        "suppliers": [
            {"name": "NOC Libya", "role": "гос. нефтяная корпорация / учёт добычи", "confidence": "high"},
            {"name": "IOC (Eni и др.)", "role": "upstream JV / сервис", "confidence": "medium", "note": "конфигурация активов менялась"},
        ],
        "keyProjects": [
            {"name": "Восстановление стабильной добычи / терминалов", "status": "хронический риск остановок", "note": "блокады = главный сценарный драйвер", "asOf": "2024–2025"},
            {"name": "Газовые поставки в Италию (исторические коридоры)", "status": "действует с оговоркой", "sourceUrl": "https://www.eia.gov/international/analysis/country/LBY"},
        ],
        "decisionMakers": [
            {"name": "NOC", "role": "операционный контроль upstream/экспорта", "confidence": "high"},
            {"name": "Минэнерго / конкурирующие центры власти", "role": "политика сектора", "confidence": "medium", "note": "институциональная фрагментация"},
        ],
        "facts": [
            {"label": "Добыча нефти", "value": "~1,16 млн барр./сут.", "year": "2024", "asOf": "2024", "note": "EIA", "sourceUrl": "https://www.eia.gov/international/analysis/country/LBY"},
            {"label": "Доказанные запасы нефти", "value": "~48 млрд барр.", "year": "2024", "asOf": "2024", "note": "EIA/OPEC open estimates", "sourceUrl": "https://www.eia.gov/international/analysis/country/LBY"},
        ],
        "confidence": "high",
        "sources": ["EIA Libya Country Analysis", "OPEC ASB", "World Bank WDI", "SIPRI via WDI"],
        "note": "Волатильность добычи важнее «средней» цифры.",
    },
    interesting=[
        {"label": "Экспортёр с неполным доступом к свету", "value": "При ~1+ млн барр./сут. доступ к электроэнергии лишь ~77% (2024 WDI) — редкий разрыв потенциал/сеть", "year": "2024", "asOf": "2024", "sourceUrl": "https://data.worldbank.org/indicator/EG.ELC.ACCS.ZS"},
        {"label": "Блокады как «кран»", "value": "Остановки терминалов/полей способны срезать добычу на сотни тыс. барр./сут. за недели — ключевой рыночный риск (EIA)", "asOf": "2024", "sourceUrl": "https://www.eia.gov/international/analysis/country/LBY"},
    ],
    sources=["EIA Libya", "World Bank WDI", "SIPRI via WDI"],
    economy=[{"label": "Профиль", "value": "Нефтезависимое государство; фиск и валюта от сырой нефти", "asOf": "2024"}],
    trade=[{"role": "export", "partners": "Европа (Италия и др.), Азия", "goods": "Сырая нефть", "year": "2024", "note": "EIA"},
           {"role": "import", "partners": "Турция, Китай, ЕС и др.", "goods": "Потребтовары, оборудование", "note": "с оговоркой"}],
)

_reg(
    "GHA",
    summary="Производитель нефти и газа Западной Африки (Jubilee/TEN/SGN). Валюта и бюджет чувствительны к нефтегазовым поступлениям; электроэнергия — смесь газа, гидро и импорта топлива. ВТС с ДРК — нет данных.",
    data_level="rich",
    energy={
        "summary": "Offshore нефть + газ для внутренней генерации и экспорта. PIAC/MoF фиксируют десятки млн баррелей нефти в год и существенные объёмы газа. Высокий доступ к электроэнергии относительно региона, но топливный импорт всё ещё заметен.",
        "oilProduction": "2023–2024: порядка ~48 млн барр. нефти за год (PIAC / Petroleum reports) — около 130 тыс. барр./сут. в среднем; точная суточная — с оговоркой по методике.",
        "gasProduction": "~280 511 MMscf газа (2024, отраслевые/PIAC сводки) — в основном для внутренней генерации.",
        "reserves": "Коммерческие запасы Jubilee/TEN/SGN; точная цифра proven в наборе — с оговоркой.",
        "exploration": "Глубоководный шельф; доразведка и brownfield. Качественно.",
        "exportShare": "Нефть — значимая статья экспорта; какао/золото конкурируют. Топливо ~26% товарного импорта (2024 WDI).",
        "minerals": "Золото — крупный экспортёр; не «energy transition critical» как кобальт, но важно для валюты.",
        "electricity": "Доступ ~91,9% (2024 WDI). Генерация: газ + гидро + нефтепродукты; WAGP/импорт газа с Нигерии — контекст.",
        "infrastructure": "FPSO на Jubilee/TEN; газопроводы к ТЭС; порты Tema/Takoradi.",
        "buyers": [
            {"name": "Китай / Европа / др.", "role": "покупатели сырой нефти", "confidence": "medium", "asOf": "2023–2024"},
            {"name": "Внутренние ТЭС", "role": "газ для генерации", "confidence": "high"},
        ],
        "suppliers": [
            {"name": "GNPC", "role": "нац. нефтяная компания / equity", "confidence": "high"},
            {"name": "Tullow / Kosmos / Eni и партнёры", "role": "операторы полей", "confidence": "high"},
        ],
        "keyProjects": [
            {"name": "Jubilee / TEN", "status": "добыча", "note": "базовые нефтяные активы", "asOf": "2024"},
            {"name": "Sankofa–Gye Nyame (SGN)", "status": "газ+конденсат", "note": "Eni и партнёры"},
            {"name": "WAGP", "status": "действует", "note": "импорт нигерийского газа с ограничениями по объёму"},
        ],
        "decisionMakers": [
            {"name": "Ministry of Energy / Petroleum", "role": "политика", "confidence": "high"},
            {"name": "GNPC", "role": "госдоля upstream", "confidence": "high"},
            {"name": "PIAC", "role": "публичный мониторинг нефтедоходов", "confidence": "high"},
        ],
        "facts": [
            {"label": "Добыча нефти (годовая)", "value": "~48,2 млн барр.", "year": "2023–2024", "asOf": "2024", "note": "PIAC / MoF Petroleum Report", "sourceUrl": "https://www.piacghana.org/"},
            {"label": "Добыча газа", "value": "~280 511 MMscf", "year": "2024", "asOf": "2024", "note": "отраслевые/PIAC сводки", "sourceUrl": "https://www.piacghana.org/"},
        ],
        "confidence": "high",
        "sources": ["PIAC Ghana", "MoF Petroleum Reports", "World Bank WDI", "SIPRI via WDI"],
    },
    interesting=[
        {"label": "Нефть есть — бензин всё равно импортный сюжет", "value": "Топливо ~26% товарного импорта (2024 WDI) при собственной добыче — узкое место переработки/баланса продуктов", "year": "2024", "asOf": "2024", "sourceUrl": "https://data.worldbank.org/indicator/TM.VAL.FUEL.ZS.UN"},
    ],
    sources=["PIAC", "World Bank WDI", "SIPRI via WDI"],
    economy=[{"label": "Профиль", "value": "Нефть, золото, какао; нижняя/средняя доходность", "asOf": "2024"}],
    trade=[{"role": "export", "partners": "Китай, Индия, Швейцария, ЕС и др.", "goods": "Золото, нефть, какао", "note": "с оговоркой WITS"},
           {"role": "import", "partners": "Китай, США, ЕС", "goods": "Машины, топливо, потреб.", "note": "с оговоркой"}],
)

_reg(
    "GAB",
    summary="Зрелый нефтеэкспортёр Центральной Африки (~4-й по добыче в SSA). Нефть даёт порядка 60% экспорта и ~40% бюджетных доходов (оценки WB). Высокий доступ к электроэнергии; ВИЭ в потреблении высоки за счёт биомассы/гидро.",
    data_level="rich",
    energy={
        "summary": "Классическая нефтезависимая экономика ЦАфрики. Добыча порядка 200+ тыс. барр./сут.; операторы — Perenco, Assala и др. Дерево/марганец дополняют экспорт, но нефть остаётся фискальным якорем.",
        "oilProduction": "~224 тыс. барр./сут. (2024, открытые сводки OPEC/WB notes) — 4-й производитель SSA.",
        "gasProduction": "Попутный газ / ограниченные объёмы; крупного СПГ-экспорта нет. Качественно.",
        "reserves": "Зрелые запасы; точная proven — с оговоркой по источнику.",
        "exploration": "Brownfield + ограниченные новые кампании; фокус на продлении плато.",
        "exportShare": "Нефть ~60% экспорта / ~40% доходов бюджета (World Bank Gabon notes). Топливный импорт относительно низкий (~7% в 2023 WDI).",
        "minerals": "Марганец — заметный не-нефтяной экспорт; урановые темы вторичны vs NAM.",
        "electricity": "Доступ ~95% (2024 WDI) — один из лучших в ЦАфрике. Генерация: гидро + тепловая.",
        "infrastructure": "Терминалы/НПЗ Cap Lopez и др.; трубопроводная обвязка зрелых полей.",
        "buyers": [
            {"name": "Китай / Азия / Европа", "role": "покупатели сырой нефти", "confidence": "medium", "asOf": "2023–2024"},
        ],
        "suppliers": [
            {"name": "Perenco / Assala Energy и др.", "role": "операторы upstream", "confidence": "high"},
            {"name": "Gabon Oil Company", "role": "нац. участие", "confidence": "medium"},
        ],
        "keyProjects": [
            {"name": "Поддержание добычи на зрелых полях", "status": "ongoing", "note": "снижение естественное без бурения"},
        ],
        "decisionMakers": [
            {"name": "Министерство нефти / углеводородов", "role": "политика", "confidence": "high"},
            {"name": "Gabon Oil Company", "role": "госдоля", "confidence": "medium"},
        ],
        "facts": [
            {"label": "Добыча нефти", "value": "~224 тыс. барр./сут.", "year": "2024", "asOf": "2024", "note": "OPEC/WB open notes", "sourceUrl": "https://www.opec.org/"},
            {"label": "Нефть в экспорте / доходах", "value": "~60% экспорта / ~40% доходов", "year": "2023–2024", "asOf": "2024", "note": "World Bank Gabon notes", "sourceUrl": "https://www.worldbank.org/en/country/gabon"},
        ],
        "confidence": "high",
        "sources": ["World Bank Gabon", "OPEC", "World Bank WDI", "SIPRI via WDI"],
    },
    interesting=[
        {"label": "Высокий доступ к свету при нефтезависимости", "value": "Доступ к электроэнергии ~95% (2024) при нефти как якоре экспорта — atypical для ЦАфрики", "year": "2024", "asOf": "2024", "sourceUrl": "https://data.worldbank.org/indicator/EG.ELC.ACCS.ZS"},
    ],
    sources=["World Bank Gabon", "OPEC", "WDI", "SIPRI via WDI"],
)

_reg(
    "MOZ",
    summary="Крупнейший газовый upside Африки (Rovuma). Coral Sul FLNG уже экспортирует СПГ; Area 1 TotalEnergies — флагманский onshore СПГ с security-связкой Cabo Delgado. Уголь и гидро — legacy экспорт/генерация.",
    data_level="rich",
    energy={
        "summary": "Газ Rovuma переводит Мозамбик из угольно-гидро профиля в СПГ-экспортёра. Coral Sul (Eni) работает с 2022; Area 1 (TotalEnergies) — после снятия force majeure (2025) снова в фокусе FID/строительства. Безопасность на севере — условие потоков.",
        "oilProduction": "Незначительная vs газ. Не нефтяной экспортёр.",
        "gasProduction": "Coral Sul FLNG: коммерческий СПГ с 2022 (Eni). Полный потенциал Area 1/4 — десятки Mtpa в сценариях отраслевых обзоров (с оговоркой по FID/срокам).",
        "reserves": "Гигантские запасы газа Rovuma Basin (Area 1/4) — одни из крупнейших открытий XXI в. в Африке (EIA/отраслевые).",
        "exploration": "Rovuma offshore/onshore; Coral Norte FID обсуждается как следующий FLNG.",
        "exportShare": "Исторически уголь + алюминий/с.-х.; СПГ становится новой якорь-статьёй. Топливо ~21% товарного импорта (2024 WDI).",
        "minerals": "Уголь (экспорт через порты); графит/др. critical minerals — растущий интерес, цифры доли — с оговоркой.",
        "electricity": "Доступ ~36,9% (2024 WDI). Крупная гидрогенерация (Cahora Bassa) + экспорт в SAPP; внутренний доступ отстаёт.",
        "infrastructure": "Coral Sul FLNG; будущий onshore СПГ Area 1; угольные терминалы; линии на ЮАР/Zimbabwe.",
        "buyers": [
            {"name": "Покупатели СПГ Coral Sul (Азия/Европа)", "role": "СПГ", "confidence": "high", "asOf": "2023–2025", "note": "контракты Eni/партнёров"},
            {"name": "ЮАР / SAPP", "role": "электроэнергия Cahora Bassa", "confidence": "high"},
        ],
        "suppliers": [
            {"name": "Eni (+partners)", "role": "Coral Sul FLNG оператор", "confidence": "high"},
            {"name": "TotalEnergies (+Area 1 partners)", "role": "onshore СПГ Mozambique LNG", "confidence": "high"},
            {"name": "ExxonMobil / CNPC и др.", "role": "Area 4 / смежные", "confidence": "medium"},
        ],
        "keyProjects": [
            {"name": "Coral Sul FLNG", "status": "в добыче/экспорте с 2022", "note": "Eni", "asOf": "2022+", "sourceUrl": "https://www.eia.gov/international/analysis/country/MOZ"},
            {"name": "Mozambique LNG (Area 1)", "status": "перезапуск после FM (2025)", "note": "TotalEnergies; security Cabo Delgado", "asOf": "2025"},
            {"name": "Coral Norte", "status": "FID/подготовка", "note": "второй FLNG"},
        ],
        "decisionMakers": [
            {"name": "ENH", "role": "нац. углеводородная компания", "confidence": "high"},
            {"name": "Министерство минеральных ресурсов и энергетики", "role": "политика", "confidence": "high"},
            {"name": "TotalEnergies / Eni country leads", "role": "операторы мегапроектов", "confidence": "high"},
        ],
        "facts": [
            {"label": "Coral Sul", "value": "СПГ-экспорт с 2022", "year": "2022", "asOf": "2022", "note": "Eni / EIA", "sourceUrl": "https://www.eia.gov/international/analysis/country/MOZ"},
            {"label": "Area 1 FM", "value": "force majeure снят (2025)", "year": "2025", "asOf": "2025", "note": "TotalEnergies / trade.gov / отраслевые", "sourceUrl": "https://www.trade.gov/"},
        ],
        "confidence": "high",
        "sources": ["EIA Mozambique", "TotalEnergies/Eni releases", "World Bank WDI", "ISS Africa (security context)"],
        "note": "Security Cabo Delgado — неотделима от СПГ-таймлайна.",
    },
    interesting=[
        {"label": "СПГ при доступе к свету <40%", "value": "Экспорт газа мирового класса при доступе к электроэнергии ~37% (2024) — классический enclave-паттерн", "year": "2024", "asOf": "2024", "sourceUrl": "https://data.worldbank.org/indicator/EG.ELC.ACCS.ZS"},
        {"label": "Безопасность = FID", "value": "Войска Руанды/SADC-контекст в Cabo Delgado прямо влияют на график Area 1 (открытые обзоры ISS/прессы)", "asOf": "2024–2025"},
    ],
    sources=["EIA Mozambique", "World Bank WDI", "SIPRI via WDI"],
    neighbor=False,
)

_reg(
    "SEN",
    summary="Новый нефтегазёр: Sangomar Phase 1 (Woodside) с июня 2024; GTA LNG совместно с Мавританией (BP) — first LNG 2025. Быстрый переход от импортёра топлива к производителю.",
    data_level="rich",
    energy={
        "summary": "Сенегал входит в клуб производителей: нефть Sangomar (~100 kb/d FPSO design) и трансграничный газ GTA. Petrosen — нац. партнёр. Электроэнергия ещё сильно завязана на импорт топлива (~32% товарного импорта, 2024).",
        "oilProduction": "Sangomar Phase 1: first oil июнь 2024; FPSO design capacity ~100 тыс. барр./сут. (Woodside). Фактическая средняя — ramp-up, с оговоркой.",
        "gasProduction": "GTA (Greater Tortue Ahmeyim) с Мавританией: BP, first LNG 2025, ~2,4 Mt/y Phase 1 (проектные).",
        "reserves": "Sangomar + GTA — коммерчески значимые; точные proven — с оговоркой.",
        "exploration": "Шельф MSGBC basin; follow-on фазы Sangomar/GTA.",
        "exportShare": "Исторически рыба/фосфаты/услуги; нефть/СПГ становятся новыми якорями. Топливо всё ещё ~31,5% импорта (2024 WDI).",
        "minerals": "Фосфаты — legacy экспорт; не critical minerals класса ДРК.",
        "electricity": "Доступ ~82,9% (2024 WDI). Генерация: ТЭС на импортном топливе + растущие ВИЭ; газ GTA может снизить нефтезависимость генерации.",
        "infrastructure": "FPSO Sangomar; FLNG GTA на морской границе SEN/MRT; порты Дакара.",
        "buyers": [
            {"name": "Глобальный рынок нефти/СПГ", "role": "Sangomar crude / GTA LNG", "confidence": "medium", "asOf": "2024–2025"},
        ],
        "suppliers": [
            {"name": "Woodside", "role": "оператор Sangomar", "confidence": "high"},
            {"name": "BP (+Kosmos, Petrosen, SMH)", "role": "GTA LNG", "confidence": "high"},
            {"name": "Petrosen", "role": "нац. компания", "confidence": "high"},
        ],
        "keyProjects": [
            {"name": "Sangomar Phase 1", "status": "в добыче с июня 2024", "note": "~100 kb/d design", "asOf": "2024", "sourceUrl": "https://www.woodside.com/"},
            {"name": "GTA LNG Phase 1", "status": "first LNG 2025 (проект)", "note": "~2,4 Mt/y; joint SEN–MRT", "asOf": "2025"},
        ],
        "decisionMakers": [
            {"name": "Petrosen", "role": "госдоля / политика upstream", "confidence": "high"},
            {"name": "Министерство нефти и энергетики", "role": "регулятор/политика", "confidence": "high"},
        ],
        "facts": [
            {"label": "Sangomar first oil", "value": "июнь 2024; ~100 kb/d design", "year": "2024", "asOf": "2024", "note": "Woodside", "sourceUrl": "https://www.woodside.com/"},
            {"label": "GTA LNG Phase 1", "value": "~2,4 Mt/y; first LNG 2025", "year": "2025", "asOf": "2025", "note": "BP / Policy Center", "sourceUrl": "https://www.bp.com/"},
        ],
        "confidence": "high",
        "sources": ["Woodside", "BP GTA", "Policy Center", "World Bank WDI", "SIPRI via WDI"],
    },
    interesting=[
        {"label": "От импортёра к производителю за 18 месяцев", "value": "First oil Sangomar (2024) и first LNG GTA (2025) — редкий двойной старт", "asOf": "2024–2025"},
    ],
    sources=["Woodside", "BP", "World Bank WDI", "SIPRI via WDI"],
)

_reg(
    "TCD",
    summary="Нефтезависимое государство Сахеля: добыча порядка 125+ тыс. барр./сут., нефть доминирует в экспорте. Трубопровод через Камерун (COTCO) — критическая инфраструктура. Крайне низкий доступ к электроэнергии.",
    data_level="rich",
    energy={
        "summary": "Чад — суша, нефть Doba и связанных полей, экспорт через Cameroon pipeline. Нефтяная рента существенна для ВВП. Электроэнергия и доступ к сети — одни из худших в выборке; ВИЭ в статистике потребления высоки из‑за биомассы.",
        "oilProduction": "~126–127 тыс. барр./сут. (открытые EIA/отраслевые оценки).",
        "gasProduction": "Нет значимого газового экспорта. Качественно.",
        "reserves": "Ограниченные vs гигантов OPEC; коммерчески значимы для фиска Чада.",
        "exploration": "Ограниченная ГРР на фоне security/логистики Сахеля.",
        "exportShare": "Нефть доминирует в экспорте. Нефтяная рента ~16,8% ВВП (2021 WDI). Партнёры по экспорту — UAE/Малайзия/Германия/NL/Китай (нац. статистика/зеркала, с оговоркой).",
        "minerals": "Не драйвер vs нефть.",
        "electricity": "Доступ лишь ~13,4% (2024 WDI) — критический дефицит. Генерация — малые ТЭС/дизель.",
        "infrastructure": "Chad–Cameroon Pipeline (COTCO) → терминал Kribi — единственный крупный экспортный коридор.",
        "buyers": [
            {"name": "ОАЭ / Малайзия / Европа / Китай", "role": "покупатели чадской нефти (зеркала статистики)", "confidence": "medium", "asOf": "2024–2025", "note": "INSEED / Comtrade mirrors"},
        ],
        "suppliers": [
            {"name": "SOC / IOC на полях Doba", "role": "upstream", "confidence": "medium"},
            {"name": "COTCO", "role": "экспортный трубопровод через Камерун", "confidence": "high"},
        ],
        "keyProjects": [
            {"name": "Chad–Cameroon Pipeline", "status": "действует", "note": "single point of failure для экспорта", "asOf": "2024"},
        ],
        "decisionMakers": [
            {"name": "Министерство нефти / гидрокарбонов", "role": "политика", "confidence": "high"},
            {"name": "Нац. нефтяные структуры / SOC", "role": "equity", "confidence": "medium"},
        ],
        "facts": [
            {"label": "Добыча нефти", "value": "~126–127 тыс. барр./сут.", "year": "2023–2024", "asOf": "2024", "note": "EIA/открытые оценки", "sourceUrl": "https://www.eia.gov/"},
        ],
        "confidence": "medium",
        "sources": ["EIA", "INSEED Tchad", "World Bank WDI", "UN Comtrade mirrors", "SIPRI via WDI"],
        "note": "Security Сахеля влияет на логистику и восприятие риска.",
    },
    interesting=[
        {"label": "Нефть без света", "value": "Нефтеэкспортёр с доступом к электроэнергии ~13% (2024) — один из самых жёстких разрывов в Африке", "year": "2024", "asOf": "2024", "sourceUrl": "https://data.worldbank.org/indicator/EG.ELC.ACCS.ZS"},
    ],
    sources=["EIA", "World Bank WDI", "SIPRI via WDI"],
)

_reg(
    "NAM",
    summary="Горячая ГРР-история: Venus (TotalEnergies) и Graff (Shell) на глубоководье. Пока не производитель нефти; уран — ~12% мировой добычи (2024). Mining + возможный нефтегаз будущего.",
    data_level="rich",
    energy={
        "summary": "Намибия — mining-экспортёр (уран, алмазы, металлы) с потенциальным нефтяным скачком после открытий Orange Basin. Электроэнергия частично импортируется из SAPP; доступ ~59%.",
        "oilProduction": "Промышленной добычи нефти нет (2024–2025). Открытия Venus/Graff — оценка коммерциализации, не барр./сут.",
        "gasProduction": "Нет значимой добычи. Качественно.",
        "reserves": "Ресурсы Venus/Graff оцениваются отраслевыми обзорами как крупные; proven reserves нефти — пока не в статусе производящей страны.",
        "exploration": "Orange Basin deepwater: TotalEnergies (Venus), Shell (Graff) и follow-ups — один из самых горячих ГРР-сюжетов Африки 2022–2025.",
        "exportShare": "Mining (уран, алмазы, металлы) доминирует. Топливо ~16% товарного импорта (2024 WDI).",
        "minerals": "Уран ~12% мировой добычи (2024, USGS/отраслевые). Также алмазы, цинк и др.",
        "electricity": "Доступ ~59,3% (2024 WDI). Импорт из SAPP + собственная генерация (уголь/ВИЭ).",
        "infrastructure": "Порты Walvis Bay/Lüderitz; урановые рудники; будущая нефтегазовая обвязка — впереди FID.",
        "buyers": [
            {"name": "Глобальные покупатели урана / алмазов", "role": "mining export", "confidence": "high", "asOf": "2024"},
        ],
        "suppliers": [
            {"name": "TotalEnergies", "role": "оператор Venus (ГРР)", "confidence": "high"},
            {"name": "Shell", "role": "оператор Graff (ГРР)", "confidence": "high"},
            {"name": "Урановые компании (Rossing/Husab и др.)", "role": "mining", "confidence": "high"},
        ],
        "keyProjects": [
            {"name": "Venus (TotalEnergies)", "status": "оценка/аппрейзал", "note": "deepwater Orange Basin", "asOf": "2024–2025"},
            {"name": "Graff (Shell)", "status": "оценка", "note": "deepwater", "asOf": "2024–2025"},
        ],
        "decisionMakers": [
            {"name": "Ministry of Mines and Energy", "role": "политика mining/oil", "confidence": "high"},
            {"name": "NAMCOR", "role": "нац. нефтегазовая", "confidence": "high"},
        ],
        "facts": [
            {"label": "Добыча нефти", "value": "0 (промышленной нет)", "year": "2024", "asOf": "2024", "note": "EIA/отраслевые", "sourceUrl": "https://www.eia.gov/"},
            {"label": "Уран — доля мира", "value": "~12% мировой добычи", "year": "2024", "asOf": "2024", "note": "USGS Namibia / отраслевые", "sourceUrl": "https://www.usgs.gov/centers/national-minerals-information-center"},
        ],
        "confidence": "high",
        "sources": ["S&P/WoodMac обзоры", "USGS Namibia", "World Bank WDI", "SIPRI via WDI"],
    },
    interesting=[
        {"label": "Уран сегодня, нефть — опцион", "value": "Реальный экспорт сейчас — mining (уран ~12% мира); нефть Venus/Graff ещё не в баррелях", "asOf": "2024", "sourceUrl": "https://www.usgs.gov/centers/national-minerals-information-center"},
    ],
    sources=["USGS", "World Bank WDI", "SIPRI via WDI", "отраслевые ГРР-обзоры"],
)

_reg(
    "GNQ",
    summary="Нефтегазовый экспортёр Гвинейского залива: нефть + СПГ (Punta Europa / EG LNG). Малое население, высокая подушевая нефтезависимость; добыча на зрелой траектории снижения без новых вводов.",
    data_level="rich",
    energy={
        "summary": "Экваториальная Гвинея — классический petroleum state: сырая нефть и СПГ доминируют в экспорте. Зрелые поля требуют brownfield/ГРР, иначе спад добычи.",
        "oilProduction": "Порядка ~100–150 тыс. барр./сут. в последние годы (OPEC/открытые оценки; точная — с оговоркой по году).",
        "gasProduction": "СПГ через EG LNG (Punta Europa); попутный газ с нефтяных полей.",
        "reserves": "Ограниченные vs гигантов; продление плато зависит от ГРР.",
        "exploration": "Шельф / gas monetization; интерес к новым блокам с оговоркой по инвестиционному климату.",
        "exportShare": "Нефть+СПГ — почти весь товарный экспорт. Нефтяная рента высока в годы высоких цен (WDI).",
        "minerals": "Не драйвер.",
        "electricity": "Доступ высокий относительно ЦАфрики (см. WDI-факт); сеть остров/континент разделена.",
        "infrastructure": "EG LNG Punta Europa; нефтяные терминалы; Bioko vs Río Muni логистика.",
        "buyers": [
            {"name": "США / Европа / Азия", "role": "нефть и СПГ", "confidence": "medium", "asOf": "2023–2024"},
        ],
        "suppliers": [
            {"name": "GEPetrol", "role": "нац. компания", "confidence": "high"},
            {"name": "IOC (ExxonMobil, Marathon legacy, и др.)", "role": "upstream / LNG", "confidence": "medium"},
        ],
        "keyProjects": [
            {"name": "EG LNG (Punta Europa)", "status": "действует", "note": "монетизация газа", "asOf": "2024"},
            {"name": "Brownfield / новые блоки", "status": "нужны для удержания добычи", "note": "спад без инвестиций"},
        ],
        "decisionMakers": [
            {"name": "Министерство шахт и углеводородов", "role": "политика", "confidence": "high"},
            {"name": "GEPetrol", "role": "госдоля", "confidence": "high"},
        ],
        "facts": [
            {"label": "Профиль", "value": "нефть + СПГ экспортёр", "year": "2024", "asOf": "2024", "note": "OPEC/EIA open", "sourceUrl": "https://www.opec.org/"},
        ],
        "confidence": "medium",
        "sources": ["OPEC", "EIA", "World Bank WDI", "SIPRI via WDI"],
    },
    interesting=[
        {"label": "Маленькая страна — большой баррель на человека", "value": "Нефтегаз доминирует в экспорте при малом населении — типичный petroleum enclave Гвинейского залива", "asOf": "2024"},
    ],
    sources=["OPEC", "World Bank WDI", "SIPRI via WDI"],
)

_reg(
    "CMR",
    summary="Транзитная и умеренно нефтегазовая экономика: собственная добыча + критический трубопровод Чада (COTCO) и роль СПГ/нефтяного хаба Центральной Африки. Гидро — база электроэнергии.",
    data_level="rich",
    energy={
        "summary": "Камерун — и производитель, и транзитный коридор чадской нефти. SNH — ключевой госактор. Электроэнергия опирается на гидро; доступ умеренный.",
        "oilProduction": "Умеренная добыча порядка десятков тыс. барр./сут. (открытые оценки; ниже пиков прошлых десятилетий).",
        "gasProduction": "Газ для внутренней генерации и ограниченного экспорта; СПГ/FLNG темы — с оговоркой по статусу проектов.",
        "reserves": "Ограниченные vs соседей-гигантов.",
        "exploration": "Шельф/суша; brownfield.",
        "exportShare": "Нефть + с.-х. (какао и др.) + транзит. Топливный импорт присутствует (см. WDI).",
        "minerals": "Бокситы/др. — потенциал; не главный текущий экспорт vs нефть/какао.",
        "electricity": "Гидробаза; доступ — см. WDI-факт. Дефициты в пике нагрузки — качественно.",
        "infrastructure": "COTCO pipeline → Kribi; порты Douala/Kribi; гидростанции.",
        "buyers": [
            {"name": "Глобальные покупатели нефти", "role": "собственная + транзит чадской", "confidence": "medium"},
        ],
        "suppliers": [
            {"name": "SNH", "role": "нац. углеводороды", "confidence": "high"},
            {"name": "COTCO", "role": "транзит чадской нефти", "confidence": "high"},
        ],
        "keyProjects": [
            {"name": "Chad–Cameroon Pipeline / Kribi", "status": "действует", "note": "региональный критический актив", "asOf": "2024"},
        ],
        "decisionMakers": [
            {"name": "SNH", "role": "госсектор углеводородов", "confidence": "high"},
            {"name": "Министерство водных ресурсов и энергетики", "role": "электро/ВИЭ", "confidence": "high"},
        ],
        "facts": [],
        "confidence": "medium",
        "sources": ["SNH", "World Bank WDI", "EIA", "SIPRI via WDI"],
    },
    interesting=[
        {"label": "Транзит важнее собственной добычи", "value": "Трубопровод Чада через Камерун — геоэкономический актив не меньшей важности, чем свои баррели", "asOf": "2024"},
    ],
    sources=["World Bank WDI", "SIPRI via WDI", "открытые обзоры SNH/COTCO"],
)

_reg(
    "CIV",
    summary="Крупнейшая экономика франкофонной Западной Африки. Нефть/газ умеренные (CNR и др.), но важны для генерации; какао — якорь экспорта. Растущий хаб ВИЭ и газовой генерации региона.",
    data_level="rich",
    energy={
        "summary": "Кот-д’Ивуар — нетто-интерес к газу для ТЭС и умеренная нефть. Электроэкспорт в соседей WAPP — стратегическая тема. Высокий относительно региона доступ к сети.",
        "oilProduction": "Умеренная оффшор/оншор добыча (десятки тыс. барр./сут. в открытых оценках; с оговоркой).",
        "gasProduction": "Газ в основном для внутренней генерации; импорт/свопы по региону — качественно.",
        "reserves": "Ограниченные vs NGA/AGO.",
        "exploration": "Шельф; фокус на газе для power.",
        "exportShare": "Какао доминирует в экспорте; нефть не главный якорь. Топливо — заметная статья импорта (WDI).",
        "minerals": "Марганец/др. — вторично vs какао.",
        "electricity": "Относительно сильная система WAPP; доступ — см. WDI. Газ+гидро+ВИЭ.",
        "infrastructure": "ТЭС на газе; порты Abidjan/San Pedro; межсистемные связи WAPP.",
        "buyers": [
            {"name": "Соседи WAPP", "role": "возможный экспорт электроэнергии", "confidence": "medium"},
        ],
        "suppliers": [
            {"name": "PETROCI", "role": "нац. нефтегаз", "confidence": "high"},
            {"name": "CNR / IOCs", "role": "upstream", "confidence": "medium"},
            {"name": "CIE / CI-Energies", "role": "электроэнергия", "confidence": "high"},
        ],
        "keyProjects": [
            {"name": "Газовая генерация + WAPP экспорт", "status": "приоритет политики", "asOf": "2024–2025"},
        ],
        "decisionMakers": [
            {"name": "PETROCI", "role": "углеводороды", "confidence": "high"},
            {"name": "CI-Energies / CIE", "role": "электросектор", "confidence": "high"},
        ],
        "facts": [],
        "confidence": "medium",
        "sources": ["World Bank WDI", "PETROCI/открытые обзоры", "SIPRI via WDI"],
    },
    interesting=[
        {"label": "Какао богаче нефти в экспорте", "value": "В отличие от соседей-нефтегазёров, валюту CIV делает какао; энергия — про генерацию и хаб WAPP", "asOf": "2024"},
    ],
    sources=["World Bank WDI", "SIPRI via WDI"],
)

_reg(
    "TUN",
    summary="Зрелый скромный нефтегазопроизводитель Северной Африки + растущие ВИЭ. Импорт топлива/газа критичен для баланса; туризм и промышленность зависят от надёжности энергии.",
    data_level="rich",
    energy={
        "summary": "Тунис — не крупный экспортёр, но имеет нефть/газ и развитую сеть. Дефицит газа закрывается импортом (в т.ч. алжирским контекстом). Солнечные/ветровые цели — часть стратегии.",
        "oilProduction": "Скромная добыча (десятки тыс. барр./сут. в открытых оценках; ниже пиков).",
        "gasProduction": "Собственный газ + импорт; точные bcm — с оговоркой.",
        "reserves": "Ограниченные.",
        "exploration": "Зрелые бассейны; интерес к ВИЭ сильнее, чем к крупному upstream.",
        "exportShare": "Нефть не доминирует в экспорте (текстиль, с.-х., механика). Топливный импорт существенен (WDI).",
        "minerals": "Фосфаты — важный неэнергетический ресурс.",
        "electricity": "Высокий доступ (см. WDI). Газ — база генерации; ВИЭ растут.",
        "infrastructure": "Сеть STEG; связи с соседями; порты.",
        "buyers": [
            {"name": "Внутренний рынок", "role": "основной потребитель нефти/газа", "confidence": "high"},
        ],
        "suppliers": [
            {"name": "ETAP", "role": "нац. нефтегаз", "confidence": "high"},
            {"name": "STEG", "role": "электроэнергия", "confidence": "high"},
            {"name": "Алжир (газ, контекст)", "role": "региональный поставщик", "confidence": "medium"},
        ],
        "keyProjects": [
            {"name": "ВИЭ (солнечные/ветровые парки)", "status": "расширение", "asOf": "2024–2025"},
        ],
        "decisionMakers": [
            {"name": "ETAP", "role": "upstream", "confidence": "high"},
            {"name": "STEG", "role": "электросектор", "confidence": "high"},
        ],
        "facts": [],
        "confidence": "medium",
        "sources": ["ETAP/STEG открытые отчёты", "World Bank WDI", "SIPRI via WDI"],
    },
    interesting=[
        {"label": "Фосфаты vs баррели", "value": "Фосфаты и промышленность важнее нефти в экспортной корзине — atypical для Северной Африки рядом с LBY/DZA", "asOf": "2024"},
    ],
    sources=["World Bank WDI", "SIPRI via WDI"],
)

_reg(
    "MRT",
    summary="Газовый старт с Сенегалом (GTA LNG, BP, first LNG 2025) + железорудный экспорт. Исторически нет крупной нефти; электроэнергия и доступ ограничены вне Накшота.",
    data_level="rich",
    energy={
        "summary": "Мавритания входит в СПГ через GTA (совместно с Сенегалом). Параллельно — крупный экспорт железной руды. Нефтяных баррелей почти нет; энергия для mining — отдельный узкий стык.",
        "oilProduction": "Нет значимой промышленной добычи нефти.",
        "gasProduction": "GTA LNG Phase 1 ~2,4 Mt/y (проект, jointly with Senegal); first LNG 2025 (BP).",
        "reserves": "Газовые ресурсы GTA; нефть — не драйвер.",
        "exploration": "MSGBC basin; follow-on фазы GTA.",
        "exportShare": "Железная руда доминирует; СПГ станет новой статьёй. Топливный импорт высок (WDI, где есть).",
        "minerals": "Железная руда (SNIM) — якорь экспорта; золото/медь — растут.",
        "electricity": "Доступ ограничен вне столицы (см. WDI). Дизель/импорт топлива для mining.",
        "infrastructure": "FLNG GTA; рудные порты; слабая внутренняя сеть.",
        "buyers": [
            {"name": "Покупатели СПГ GTA", "role": "газ", "confidence": "medium", "asOf": "2025"},
            {"name": "Китай / ЕС / др.", "role": "железная руда", "confidence": "high"},
        ],
        "suppliers": [
            {"name": "BP / Kosmos / SMH / Petrosen", "role": "GTA", "confidence": "high"},
            {"name": "SNIM", "role": "железорудный сектор", "confidence": "high"},
        ],
        "keyProjects": [
            {"name": "GTA LNG", "status": "first LNG 2025 (проект)", "note": "joint MRT–SEN", "asOf": "2025", "sourceUrl": "https://www.bp.com/"},
        ],
        "decisionMakers": [
            {"name": "SMH", "role": "нац. гидрокарбоны", "confidence": "high"},
            {"name": "SNIM", "role": "mining", "confidence": "high"},
        ],
        "facts": [
            {"label": "GTA LNG Phase 1", "value": "~2,4 Mt/y; first LNG 2025", "year": "2025", "asOf": "2025", "note": "BP", "sourceUrl": "https://www.bp.com/"},
        ],
        "confidence": "high",
        "sources": ["BP GTA", "World Bank WDI", "SIPRI via WDI"],
    },
    interesting=[
        {"label": "Руда сейчас, СПГ — завтра", "value": "Экспорт сегодня делает SNIM; газовый скачок GTA ещё только стартует (2025)", "asOf": "2025"},
    ],
    sources=["BP", "World Bank WDI", "SIPRI via WDI"],
)


# Generic templates for remaining stubs
GENERIC_ENERGY = {
    "BWA": dict(
        summary="Ботсвана — mining (алмазы) без промышленной нефти. Электроэнергия частично из угля и импорта SAPP; интерес к ВИЭ растёт.",
        oil="Нет промышленной добычи нефти.",
        gas="Нет значимой добычи газа.",
        minerals="Алмазы — якорь экспорта и фиска; уголь для генерации.",
        elec="Уголь + импорт SAPP; доступ — см. WDI.",
        infra="Связи SAPP; угольные ТЭС; нет нефтегазовой экспортной инфраструктуры.",
        level="partial",
        fact_extra={"label": "Нефть", "value": "нет промышленной добычи", "asOf": "2024", "note": "EIA/открытые", "sourceUrl": "https://www.eia.gov/"},
        interesting="Алмазы, не баррели: фиск Ботсваны сидит на mining, а энергия — на угле и импорте SAPP",
    ),
    "CPV": dict(
        summary="Островное государство без углеводородов. Полная зависимость от импорта топлива; активный сдвиг к ветру/солнцу.",
        oil="Нет добычи.",
        gas="Нет добычи.",
        minerals="Не драйвер.",
        elec="Высокий доступ; доля ВИЭ растёт (ветер/солнце) при сохранении ТЭС на импортном топливе.",
        infra="Островные ТЭС/ВИЭ; нет трубопроводов.",
        level="partial",
        fact_extra={"label": "Нефть/газ", "value": "нет добычи; импорт топлива", "asOf": "2024", "sourceUrl": "https://data.worldbank.org/indicator/TM.VAL.FUEL.ZS.UN"},
        interesting="100% островной импорт топлива делает каждый шторм и каждый скачок цен на нефтепродукты фискальным событием",
    ),
    "COM": dict(
        summary="Малые острова без углеводородов. Дизельная генерация + зачатки ВИЭ; критическая зависимость от импорта топлива.",
        oil="Нет добычи.",
        gas="Нет добычи.",
        minerals="Не драйвер (ваниль/гвоздика — с.-х. экспорт).",
        elec="Низкий/средний доступ; дизель доминирует.",
        infra="Островные дизель-станции.",
        level="minimal",
        fact_extra={"label": "Нефть/газ", "value": "нет; дизель-импорт", "asOf": "2024"},
        interesting="Три острова — три почти автономные дизельные энергосистемы",
    ),
    "BEN": dict(
        summary="Импортёр топлива и транзитный коридор (порт Котону). Нефти почти нет; электроэнергия — импорт/газ/гидрорегион WAPP.",
        oil="Нет значимой промышленной добычи.",
        gas="Импорт/свопы по WAGP-контексту региона — качественно.",
        minerals="Не драйвер vs хлопок/реэкспорт.",
        elec="Доступ умеренный; зависимость от импорта электроэнергии/топлива.",
        infra="Порт Котону как топливный/торговый хаб; связи WAPP.",
        level="partial",
        fact_extra={"label": "Нефть", "value": "нет значимой добычи", "asOf": "2024", "sourceUrl": "https://www.eia.gov/"},
        interesting="Порт Котону зарабатывает на чужих потоках топлива и товаров сильнее, чем на своей добыче",
    ),
    "ERI": dict(
        summary="Ограниченные открытые данные. Mining (цинк/медь/золото) важнее нефти; электроэнергия и доступ слабые. Цифры — только где есть WDI.",
        oil="Нет подтверждённой промышленной добычи в открытых срезах.",
        gas="Нет данных о значимой добыче.",
        minerals="Mining — ключевой валютный сектор (с оговоркой по данным).",
        elec="Низкий доступ (см. WDI, если есть).",
        infra="Ограниченная сеть; порты Massawa/Assab.",
        level="minimal",
        fact_extra={"label": "Данные", "value": "открытый срез скуден; WDI где доступно", "asOf": "2024"},
        interesting="Энергетика Эритреи в открытых источниках почти пуста — честный minimal, не «нет страны»",
        confidence="low",
    ),
    "DJI": dict(
        summary="Порт-государство и военный хаб без своей нефти. Полная зависимость от импорта топлива; растёт интерес к геотермии и импорту эфиопской гидроэлектроэнергии.",
        oil="Нет добычи.",
        gas="Нет добычи.",
        minerals="Не драйвер; услуги порта/логистика — якорь.",
        elec="Импорт из Эфиопии + местные ТЭС; доступ относительно высок для города-государства.",
        infra="Порт / бункеровка; линия электропередачи Eth–Dji.",
        level="partial",
        fact_extra={"label": "Нефть/газ", "value": "нет добычи; бункеровка/импорт", "asOf": "2024"},
        interesting="Чужая гидроэнергия Эфиопии и чужое топливо кормят один из самых милитаризованных портов Африки",
    ),
    "GMB": dict(
        summary="Маленькая экономика без углеводородов. Дизель/импорт топлива; ВИЭ в зачатке.",
        oil="Нет добычи.",
        gas="Нет добычи.",
        minerals="Не драйвер.",
        elec="Ограниченный доступ; дизель.",
        infra="Малые ТЭС; нет трубопроводов.",
        level="minimal",
        fact_extra={"label": "Нефть/газ", "value": "нет; импорт топлива", "asOf": "2024"},
        interesting="Вся энергетика страны умещается в логистику импортного дизеля через Банжул",
    ),
    "GIN": dict(
        summary="Горнодобывающая держава (бокситы, железо Simandou) без крупной нефти. Энергия для mining — главный спрос; гидропотенциал высок, доступ населения отстаёт.",
        oil="Нет значимой добычи нефти.",
        gas="Нет значимой добычи.",
        minerals="Бокситы — мировой класс; железо Simandou — трансформационный проект.",
        elec="Гидропотенциал vs низкий доступ населения (WDI).",
        infra="Порты бокситов; будущая инфраструктура Simandou; слабая нацсеть.",
        level="partial",
        fact_extra={"label": "Нефть", "value": "нет значимой добычи", "asOf": "2024", "sourceUrl": "https://www.eia.gov/"},
        interesting="Simandou может изменить энергоспрос быстрее, чем жилищную электрификацию",
    ),
    "LSO": dict(
        summary="Анклав в ЮАР без углеводородов. Вода/гидро (LHDA) — стратегический экспорт в ЮАР; электроэнергия сильно связана с Eskom/SAPP.",
        oil="Нет добычи.",
        gas="Нет добычи.",
        minerals="Алмазы — ограниченно; вода важнее нефти.",
        elec="Импорт + гидро; доступ умеренный.",
        infra="Lesotho Highlands Water Project — вода/энергия в ЮАР.",
        level="partial",
        fact_extra={"label": "Нефть/газ", "value": "нет; гидро/вода — якорь", "asOf": "2024"},
        interesting="Экспортирует воду и гидроэффект в ЮАР сильнее, чем любые углеводороды",
    ),
    "LBR": dict(
        summary="Постконфликтная экономика без нефти в добыче. Дизель и импорт топлива; mining (железо/золото) создаёт точечный энергоспрос.",
        oil="Нет промышленной добычи (шельф — исторические попытки ГРР без текущего потока).",
        gas="Нет добычи.",
        minerals="Железо, золото, каучук — валюта; не oil.",
        elec="Низкий доступ (WDI); дизель в Монровии.",
        infra="Порты; слабая сеть.",
        level="minimal",
        fact_extra={"label": "Нефть", "value": "нет текущей промышленной добычи", "asOf": "2024", "sourceUrl": "https://www.eia.gov/"},
        interesting="Столица на дизеле при том, что некогда бурили шельф — ГРР не стала индустрией",
    ),
    "MDG": dict(
        summary="Остров с ничтожной нефтью и огромным биомассным потреблением. Никель/кобальт/ванил — экспорт; электрификация низкая.",
        oil="Нет значимой промышленной добычи.",
        gas="Нет.",
        minerals="Никель/кобальт (Ambatovy и др.) — energy-transition minerals.",
        elec="Низкий доступ; биомасса в быту; ТЭС на импортном топливе в городах.",
        infra="Горнорудные энергоузлы vs слабая нацсеть.",
        level="partial",
        fact_extra={"label": "Нефть", "value": "нет значимой добычи", "asOf": "2024"},
        interesting="Кобальт/никель для энергоперехода мира при том, что сами домохозяйства сидят на дровах",
    ),
    "MLI": dict(
        summary="Сахель без нефти. Золото — якорь экспорта; энергия — дизель/импорт и очаги ВИЭ. Security влияет на логистику топлива.",
        oil="Нет промышленной добычи.",
        gas="Нет.",
        minerals="Золото — ключевой экспорт.",
        elec="Низкий доступ; дизель.",
        infra="Слабая сеть; импорт топлива по коридорам.",
        level="minimal",
        fact_extra={"label": "Нефть", "value": "нет промышленной добычи", "asOf": "2024", "sourceUrl": "https://www.eia.gov/"},
        interesting="Золотой экспортёр, который любой бензовоз считает стратегическим активом",
    ),
    "MUS": dict(
        summary="Высокодоходный остров без углеводородов. Импорт топлива + сахарная биомасса/уголь в генерации; сильный сдвиг к ВИЭ.",
        oil="Нет добычи.",
        gas="Нет добычи.",
        minerals="Не драйвер.",
        elec="Почти полный доступ; смесь угля/багажы/ВИЭ/мазута.",
        infra="Порт Louis; островная энергосистема.",
        level="partial",
        fact_extra={"label": "Нефть/газ", "value": "нет добычи; импорт топлива", "asOf": "2024"},
        interesting="Один из самых электрифицированных рынков Африки при нулевой добыче нефти",
    ),
    "NER": dict(
        summary="Уран (исторически ключевой для Франции/Orano) важнее нефти. Небольшая нефть в Агадеме; экспорт через Бенинский трубопровод — с перебоями. Сахельский security-контекст.",
        oil="Небольшая добыча в бассейне Агадем; экспорт через трубопровод Benin — волатилен.",
        gas="Нет значимого экспорта.",
        minerals="Уран — стратегический mineral; золото растёт.",
        elec="Очень низкий доступ (WDI); дизель/импорт.",
        infra="Урановые рудники; нефтепровод на Бенин (статус с оговоркой).",
        level="partial",
        fact_extra={"label": "Уран", "value": "стратегический экспорт (Orano/открытые)", "asOf": "2024", "sourceUrl": "https://www.usgs.gov/centers/national-minerals-information-center"},
        interesting="Уран кормит чужие АЭС сильнее, чем собственную электрификацию",
        confidence="medium",
    ),
    "GNB": dict(
        summary="Малая экономика без углеводородов. Кешью — экспорт; энергия — дизель и импорт.",
        oil="Нет добычи (шельф — неразвит).",
        gas="Нет.",
        minerals="Не драйвер.",
        elec="Низкий доступ; дизель.",
        infra="Слабая сеть.",
        level="minimal",
        fact_extra={"label": "Нефть/газ", "value": "нет добычи", "asOf": "2024"},
        interesting="Кешью приносит валюту; киловатт-час — почти роскошь вне столицы",
    ),
    "STP": dict(
        summary="Малые острова; ГРР на шельфе с Экваториальной Гвинеей обсуждалась, промышленной добычи нет. Дизель-генерация.",
        oil="Нет текущей добычи; ГРР/раздел зон с GNQ — история без потока баррелей.",
        gas="Нет.",
        minerals="Не драйвер (какао).",
        elec="Островной дизель; растущий интерес к ВИЭ.",
        infra="Малые ТЭС.",
        level="minimal",
        fact_extra={"label": "Нефть", "value": "нет текущей добычи", "asOf": "2024", "sourceUrl": "https://www.eia.gov/"},
        interesting="Нефтяная мечта шельфа так и не стала бюджетом — дизель остался реальностью",
    ),
    "SYC": dict(
        summary="Высокий доход, нулевая добыча углеводородов. Импорт топлива; ВИЭ (солнце/ветер) как стратегия снижения зависимости.",
        oil="Нет добычи.",
        gas="Нет добычи.",
        minerals="Не драйвер; туризм/услуги.",
        elec="Высокий доступ; ТЭС на импорте + ВИЭ.",
        infra="Островная система.",
        level="partial",
        fact_extra={"label": "Нефть/газ", "value": "нет; импорт топлива", "asOf": "2024"},
        interesting="Один из самых богатых рынков Африки считает каждый литр импортного топлива",
    ),
    "SLE": dict(
        summary="Mining (железо, алмазы, рутил) без нефти. Низкая электрификация; дизель и очаги гидро.",
        oil="Нет промышленной добычи.",
        gas="Нет.",
        minerals="Железо, алмазы, rutile — валюта.",
        elec="Низкий доступ (WDI).",
        infra="Порты mining; слабая сеть.",
        level="minimal",
        fact_extra={"label": "Нефть", "value": "нет промышленной добычи", "asOf": "2024"},
        interesting="Рудники требуют мегаватты, которых нет у домохозяйств — dual energy reality",
    ),
    "SOM": dict(
        summary="Открытые данные по энергии крайне скудны. Добычи нефти нет в промышленном смысле; интерес к шельфу/наземным блокам — ГРР/политика. Электрификация минимальна вне городов на дизеле.",
        oil="Нет подтверждённой устойчивой промышленной добычи; лицензии/интересы — с высокой оговоркой.",
        gas="Нет данных о добыче.",
        minerals="Не систематизировано в открытых источниках.",
        elec="Крайне низкий доступ; частные дизель/гибридные мини-сети в городах.",
        infra="Порты; нет нац. энергосистемы в классическом смысле.",
        level="minimal",
        fact_extra={"label": "Данные", "value": "открытый срез скуден", "asOf": "2024"},
        interesting="Энергетика почти полностью «частная дизельная» — государства как единого utility почти нет",
        confidence="low",
    ),
    "ESH": dict(
        summary="Спорная территория; открытых сопоставимых WDI/EIA рядов почти нет. Фосфаты (Бу-Краа) — известный ресурсный сюжет; углеводородный профиль не подтверждён промышленной статистикой в наборе.",
        oil="Нет подтверждённой промышленной добычи в открытых сопоставимых рядах.",
        gas="Нет данных.",
        minerals="Фосфаты — ключевой известный ресурс.",
        elec="Нет сопоставимого WDI-ряда в наборе; качественно — ограничено.",
        infra="Фосфатный конвейер/порт; данные с оговоркой статуса территории.",
        level="minimal",
        fact_extra={"label": "Статус данных", "value": "нет полных WDI/EIA рядов; карточка qualitative", "asOf": "2024"},
        interesting="Фосфаты Бу-Краа известнее любой нефтяной статистики по территории",
        confidence="low",
    ),
    "SWZ": dict(
        summary="Малая экономика в орбите ЮАР. Нет углеводородов; электроэнергия — импорт Eskom/SAPP + гидро/уголь локально.",
        oil="Нет добычи.",
        gas="Нет добычи.",
        minerals="Сахар/soft commodities важнее mining oil.",
        elec="Высокая зависимость от ЮАР.",
        infra="Связи SAPP.",
        level="minimal",
        fact_extra={"label": "Нефть/газ", "value": "нет добычи", "asOf": "2024"},
        interesting="Киловатт-час здесь — почти южноафриканский импортный товар",
    ),
    "TGO": dict(
        summary="Транзитный хаб (Ломе) и фосфатный экспортёр без крупной нефти. Электроэнергия — WAPP/импорт/газ региона.",
        oil="Нет значимой добычи.",
        gas="Импорт/региональный контекст WAGP — качественно.",
        minerals="Фосфаты — якорь.",
        elec="Умеренный доступ; зависимость от импорта.",
        infra="Порт Ломе; фосфатная логистика.",
        level="partial",
        fact_extra={"label": "Нефть", "value": "нет значимой добычи", "asOf": "2024"},
        interesting="Ломе зарабатывает на чужих контейнерах и топливе сильнее, чем на своих баррелях (которых нет)",
    ),
    "BFA": dict(
        summary="Сахель, золото, без нефти. Энергия — дизель и импорт; security влияет на топливную логистику.",
        oil="Нет промышленной добычи.",
        gas="Нет.",
        minerals="Золото — ключевой экспорт.",
        elec="Низкий доступ (WDI); дизель.",
        infra="Слабая сеть; импорт топлива.",
        level="minimal",
        fact_extra={"label": "Нефть", "value": "нет промышленной добычи", "asOf": "2024", "sourceUrl": "https://www.eia.gov/"},
        interesting="Золотой экспортёр Сахеля, у которого бензовоз — объект security",
    ),
}


def build_generic(iso: str, data: dict) -> dict:
    g = GENERIC_ENERGY[iso]
    conf = g.get("confidence", "medium" if g["level"] != "minimal" else "low")
    energy = {
        "summary": g["summary"],
        "oilProduction": g["oil"],
        "gasProduction": g["gas"],
        "reserves": "Нет промышленных запасов нефти/газа мирового класса в открытых данных." if "нет" in g["oil"].lower() or "Нет" in g["oil"] else "См. текст добычи; точные proven — с оговоркой.",
        "exploration": "См. summary; крупных FID уровня NGA/MOZ нет." if iso not in ("NER", "STP") else "Ограниченная ГРР / спецпроекты — см. summary.",
        "exportShare": "См. minerals и WDI-факты по топливному импорту.",
        "minerals": g["minerals"],
        "electricity": g["elec"],
        "infrastructure": g["infra"],
        "buyers": [{"name": "Внутренний рынок / соседи", "role": "энергия и сырьё", "confidence": "low"}],
        "suppliers": [{"name": "Импорт топлива / локальные utility", "role": "снабжение", "confidence": "medium"}],
        "keyProjects": [{"name": "Электрификация / ВИЭ / mining power", "status": "приоритет развития", "note": "без углеводородного мегапроекта"}],
        "decisionMakers": [
            {"name": "Минэнерго / utility", "role": "электросектор", "confidence": "medium"},
        ],
        "facts": [g["fact_extra"]] if g.get("fact_extra") else [],
        "confidence": conf,
        "sources": ["World Bank WDI", "EIA (где применимо)", "открытые обзоры", "SIPRI via WDI"],
    }
    return base_card(
        iso,
        summary=g["summary"],
        data_level=g["level"],
        energy=energy,
        interesting=[{
            "label": "Малоизвестный акцент",
            "value": g["interesting"],
            "asOf": "2024–2025",
        }],
        sources=["World Bank WDI", "открытые обзоры", "SIPRI via WDI"],
        data=data,
        caveats=["Этап 1: акцент на энергии; ВТС-глубина не собиралась"],
    )


def build_curated(iso: str, data: dict) -> dict:
    c = CURATED[iso]
    return base_card(iso, data=data, **c)


def enrich_existing(card: dict, data: dict) -> dict:
    """Add WB-cited facts and sourceUrl/asOf without wiping rich content."""
    iso = card["iso3"]
    c = deepcopy(card)
    e = c.setdefault("energy", {})
    facts = list(e.get("facts") or [])
    have = {f.get("label") for f in facts}
    for f in wb_facts(iso, data):
        if f["label"] not in have:
            facts.append(f)
            have.add(f["label"])
        else:
            # upgrade existing with sourceUrl if missing
            for i, old in enumerate(facts):
                if old.get("label") == f["label"] and not old.get("sourceUrl"):
                    facts[i] = {**old, **{k: v for k, v in f.items() if k in ("sourceUrl", "asOf", "year") and not old.get(k)}}
    # add asOf mirroring year on facts
    for f in facts:
        if f.get("year") and not f.get("asOf"):
            f["asOf"] = f["year"]
    e["facts"] = facts
    srcs = list(e.get("sources") or [])
    for s in ("World Bank WDI", "SIPRI via WDI"):
        if s not in srcs:
            srcs.append(s)
    e["sources"] = srcs

    # interestingFacts asOf
    for f in c.get("interestingFacts") or []:
        if f.get("year") and not f.get("asOf"):
            f["asOf"] = f["year"]

    # Targeted narrative enrichment for thin cards
    if iso == "CAF":
        e["summary"] = (
            "Промышленной нефти нет (EIA 0 kb/d). Энергосистема крайне слабая: доступ к электричеству 18,2% (2024 WDI), "
            "гидро даёт порядка ~96% генерации (IRENA/открытые профили), топливо ~26% товарного импорта. "
            "Mining (алмазы/золото) с оговоркой по контролю территорий."
        )
        e["oilProduction"] = "Нет промышленной добычи (EIA: 0 kb/d)."
        e["gasProduction"] = "Нет промышленной добычи газа."
        e["electricity"] = "Доступ 18,2% (2024 WDI). Гидро доминирует в генерации (~96%, IRENA-профиль); Банги критически зависит от импортного топлива/дизеля."
        e["exportShare"] = "Нефти в экспорте нет. Топливо ~26,5% товарного импорта (2024 WDI)."
        e["confidence"] = "medium"
        e["sources"] = ["World Bank WDI", "IRENA country profile", "EIA", "SIPRI via WDI", "донорские обзоры"]
        # ensure cited facts
        extra = [
            {"label": "Добыча нефти", "value": "0 kb/d (промышленной нет)", "year": "2024", "asOf": "2024", "note": "EIA", "sourceUrl": "https://www.eia.gov/"},
            {"label": "Доступ к электроэнергии", "value": "18,2%", "year": "2024", "asOf": "2024", "note": "World Bank WDI", "sourceUrl": WB_URL["EG.ELC.ACCS.ZS"]},
            {"label": "Топливо в импорте", "value": "26,5%", "year": "2024", "asOf": "2024", "note": "WDI", "sourceUrl": WB_URL["TM.VAL.FUEL.ZS.UN"]},
            {"label": "Военные расходы", "value": "≈$71 млн", "year": "2024", "asOf": "2024", "note": "SIPRI via WDI", "sourceUrl": WB_URL["MS.MIL.XPND.CD"]},
        ]
        e["facts"] = extra
        c["dataLevel"] = "partial"
        c["interestingFacts"] = [
            {"label": "Столица на дизеле", "value": "Банги держится на импортном топливе — любой блок логистики = блэкаут", "asOf": "2024"},
            {"label": "Гидро при 18% доступа", "value": "Почти вся генерация — гидро, но домохозяйства всё равно без сети (WDI 18,2%)", "year": "2024", "asOf": "2024", "sourceUrl": WB_URL["EG.ELC.ACCS.ZS"]},
        ]
        c["sources"] = ["World Bank WDI", "IRENA", "EIA", "SIPRI via WDI"]
    elif iso == "SDN":
        e["summary"] = (
            "Война (с 2023) разрушила нормальный учёт нефтегазовых потоков. Исторически — производитель/транзитёр; "
            "текущие барр./сут. и статус НПЗ/труб — с низкой достоверностью. Электрификация и топливо — кризисные."
        )
        e["oilProduction"] = "До войны — заметная добыча; актуальный устойчивый барр./сут. в открытых срезах 2024–2025 — нет надёжного ряда (confidence low)."
        e["confidence"] = "low"
        e["note"] = "Конфликт ломает статистику; не выдумывать баррели."
        if "Доступ к электроэнергии" not in {f.get("label") for f in e.get("facts") or []}:
            pass  # wb_facts already merged
        c["dataLevel"] = "partial"
        c["interestingFacts"] = (c.get("interestingFacts") or []) + [
            {"label": "Статистика войны", "value": "Открытые барр./сут. после 2023 ненадёжны — честный low confidence важнее ложной точности", "asOf": "2024–2025"},
        ]
    elif iso == "COG":
        e["summary"] = (
            e.get("summary")
            or "Нефтеэкспортёр OPEC ЦАфрики (~260 kb/d в открытых оценках). Газ/СПГ — вторично vs нефть. ВТС-блок в наборе тонкий (этап 1 не углубляет)."
        )
        # ensure oil fact cited
        labels = {f.get("label") for f in e.get("facts") or []}
        if "Добыча нефти" not in labels and "Нефть" not in labels:
            facts.insert(0, {
                "label": "Добыча нефти",
                "value": "~260 тыс. барр./сут.",
                "year": "2023–2024",
                "asOf": "2024",
                "note": "OPEC/открытые оценки",
                "sourceUrl": "https://www.opec.org/",
            })
            e["facts"] = facts
        if not e.get("oilProduction") or "нет данных" in str(e.get("oilProduction")).lower():
            e["oilProduction"] = "~260 тыс. барр./сут. (OPEC/открытые оценки; с оговоркой по году)."
        e["confidence"] = e.get("confidence") or "medium"
        c["dataLevel"] = "partial"
    elif iso == "MWI":
        e["summary"] = (
            "Нет углеводородов. Гидро на Шире — база генерации, уязвима к засухам; доступ к электроэнергии низкий. "
            "Полная зависимость от импорта топлива."
        )
        e["oilProduction"] = "Нет промышленной добычи."
        e["gasProduction"] = "Нет."
        e["electricity"] = "Гидродоминанта + засушливые шоки; доступ — см. WDI-факт."
        e["confidence"] = "medium"
        c["dataLevel"] = "partial"
        c["interestingFacts"] = [
            {"label": "Засуха = блэкаут", "value": "Гидро на Шире делает энергетику Малави заложником уровня воды, а не цены нефти", "asOf": "2023–2025"},
        ]
    elif iso == "COD":
        # preserve VTS; only add energy citations if missing
        c["dataLevel"] = "rich"
        # do not touch marketNeeds/channels/redFlags
    else:
        # light touch: align dataLevel roughly by presence of energy substance
        if c.get("dataLevel") == "rich" and iso in ("ZMB", "ZWE", "BDI", "SSD"):
            # may stay partial if thin — leave unless clearly strong
            pass

    # Align dataLevel for known thin ones
    if iso in ("CAF", "SDN", "COG", "MWI", "ZMB", "ZWE", "BDI"):
        if c.get("dataLevel") == "rich":
            c["dataLevel"] = "partial"

    return c


def merge(batch: str):
    data = wb()
    existing = json.loads(COUNTRIES.read_text())
    by = {c["iso3"]: c for c in existing}

    targets: list[str] = []
    if batch in ("priority", "all"):
        targets += PRIORITY
    if batch in ("rest", "all"):
        targets += REST
    if batch in ("enrich", "all"):
        # enrich path handled below
        pass

    added = []
    for iso in targets:
        if iso in CURATED:
            card = build_curated(iso, data)
        else:
            card = build_generic(iso, data)
        by[iso] = card
        added.append(iso)

    if batch in ("enrich", "all"):
        for iso in list(by.keys()):
            by[iso] = enrich_existing(by[iso], data)
            if iso not in added:
                added.append(f"enrich:{iso}")

    # Sort: COD first, then alpha by iso3
    cards = list(by.values())
    cards.sort(key=lambda c: (0 if c["iso3"] == "COD" else 1, c["iso3"]))
    COUNTRIES.write_text(json.dumps(cards, ensure_ascii=False, indent=2) + "\n")
    print("wrote", COUNTRIES, "countries", len(cards), "batch", batch)
    print("touched", ", ".join(added[:40]), ("..." if len(added) > 40 else ""))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--batch", choices=["priority", "rest", "enrich", "all"], required=True)
    args = ap.parse_args()
    merge(args.batch)


if __name__ == "__main__":
    main()

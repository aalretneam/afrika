#!/usr/bin/env python3
"""Stage 4: deepen thin/minimal cards + niche energy/VTS fields. Preserves COD & energy substance."""
from __future__ import annotations

import json
from copy import deepcopy
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
COUNTRIES = ROOT / "src/data/countries.json"
WB = json.loads((ROOT / "scripts/wb_africa.json").read_text())

WDI_ELEC = "https://data.worldbank.org/indicator/EG.ELC.ACCS.ZS"
WDI_FUEL = "https://data.worldbank.org/indicator/TM.VAL.FUEL.ZS.UN"
WDI_REN = "https://data.worldbank.org/indicator/EG.FEC.RNEW.ZS"
WDI_MIL = "https://data.worldbank.org/indicator/MS.MIL.XPND.CD"
EIA = "https://www.eia.gov/"
SIPRI = "https://www.sipri.org/databases/armstransfers"
UNSC = "https://www.un.org/securitycouncil/sanctions/"
USGS = "https://www.usgs.gov/centers/national-minerals-information-center"

THIN = [
    "ESH", "ERI", "COM", "STP", "DJI", "GNB", "LSO", "SLE", "SWZ", "BEN",
    "BWA", "CPV", "GIN", "GMB", "LBR", "MUS", "TGO", "MDG", "SOM", "SYC",
    "BFA", "MLI", "NER", "MWI", "BDI", "CAF", "ZMB", "ZWE", "GAB", "GNQ", "MRT", "NAM",
]

PRIORITY_NICHE = [
    "NGA", "EGY", "DZA", "ZAF", "AGO", "MAR", "LBY", "ETH", "KEN", "SDN",
    "SSD", "RWA", "UGA", "TZA", "MOZ", "GHA", "SEN", "TUN", "CIV", "CMR", "TCD", "COD",
]


def F(label, value, asOf, note=None, url=None):
    d = {"label": label, "value": value, "asOf": asOf, "year": asOf}
    if note:
        d["note"] = note
    if url:
        d["sourceUrl"] = url
    return d


def Actor(name, role, confidence="medium", note=None, asOf="2024–2025", url=None):
    d = {"name": name, "role": role, "confidence": confidence, "asOf": asOf}
    if note:
        d["note"] = note
    if url:
        d["sourceUrl"] = url
    return d


def Proj(name, status, note=None, asOf="2024–2025", url=None):
    d = {"name": name, "status": status, "asOf": asOf}
    if note:
        d["note"] = note
    if url:
        d["sourceUrl"] = url
    return d


def merge_facts(existing, incoming):
    have = {f.get("label") for f in existing or []}
    out = list(existing or [])
    for f in incoming:
        if f["label"] not in have:
            out.append(f)
            have.add(f["label"])
    return out


def merge_interesting(existing, incoming):
    have = {f.get("label") for f in existing or []}
    out = list(existing or [])
    for f in incoming:
        if f["label"] not in have:
            out.append(f)
            have.add(f["label"])
    return out


def replace_generic_actors(existing, incoming, kind="buyers"):
    """Replace placeholder actors if generic."""
    cur = existing or []
    generic = all(
        (a.get("name") or "").startswith("Внутренний")
        or a.get("name") in ("—", "Импорт топлива / локальные utility")
        or a.get("confidence") == "none"
        for a in cur
    ) or len(cur) <= 1
    if generic or len(cur) < len(incoming):
        # keep non-generic + add incoming
        kept = [a for a in cur if a.get("name") and not (
            a.get("name").startswith("Внутренний")
            or a.get("name") in ("—", "Импорт топлива / локальные utility")
        )]
        names = {a.get("name") for a in kept}
        for a in incoming:
            if a["name"] not in names:
                kept.append(a)
                names.add(a["name"])
        return kept if kept else incoming
    # append missing
    names = {a.get("name") for a in cur}
    out = list(cur)
    for a in incoming:
        if a["name"] not in names:
            out.append(a)
    return out


def replace_generic_projects(existing, incoming):
    cur = existing or []
    generic = all(
        (p.get("name") or "").startswith("Электрификация")
        or p.get("name") == "—"
        for p in cur
    ) or not cur
    if generic:
        return list(incoming)
    names = {p.get("name") for p in cur}
    out = list(cur)
    for p in incoming:
        if p["name"] not in names:
            out.append(p)
    return out


def wb_fact(iso, code, label, url, fmt="pct"):
    d = WB.get(iso, {}).get(code)
    if not d:
        return None
    v = d["value"]
    year = str(d["year"])
    if fmt == "pct":
        val = f"{v:.1f}%".replace(".", ",") if abs(v - round(v)) >= 0.05 else f"{round(v)}%"
    elif fmt == "usd_m":
        m = v / 1e6
        val = f"≈${m/1000:.1f} млрд".replace(".", ",") if m >= 1000 else f"≈${round(m)} млн"
    else:
        val = str(v)
    return F(label, val, year, "World Bank WDI", url)


# --- Per-country depth packs -------------------------------------------------

DEPTH: dict[str, dict] = {}


def D(iso, **kwargs):
    DEPTH[iso] = kwargs


D(
    "ESH",
    ceiling=True,
    ceiling_note="Спорная территория: нет полных WDI/EIA/SIPRI рядов в открытых сопоставимых срезах.",
    interesting=[
        F("Фосфаты Бу-Краа", "Ключевой известный ресурсный актив территории", "2024", "открытые обзоры USGS/UN", USGS),
        F("Потолок данных", "Нет EG.ELC.ACCS / milex WDI для ISO ESH — честный qualitative ceiling", "2024–2026", "WDI lookup empty", WDI_ELEC),
        F("Энергетика", "Нет подтверждённой промышленной добычи нефти/газа в сопоставимых рядах", "2024", "EIA gap", EIA),
    ],
    buyers=[Actor("Покупатели фосфатов (глобальный рынок)", "mining export", "low", "объёмы/маршруты оспариваются политически")],
    suppliers=[Actor("Импорт топлива / локальная генерация", "энергоснабжение анклавов", "low")],
    projects=[Proj("Фосфатная логистика Бу-Краа → побережье", "действует с оговоркой статуса", "конвейер/порт — известный bottleneck")],
    infrastructure="Фосфатный конвейер/порт — главный logistics bottleneck; углеводородной экспортной инфры нет. Статус территории ограничивает сопоставимую статистику.",
    redFlags=["Спорный суверенитет → санкционные/репутационные риски для контрагентов", "Нет нормального milex/energy WDI ряда"],
    caveats=["Этап 4: open data объективно кончились для сопоставимых цифр"],
    dataLevel="minimal",
)

D(
    "ERI",
    interesting=[
        F("Доступ к электроэнергии", "55,3%", "2024", "WDI", WDI_ELEC),
        F("ВИЭ в потреблении", "80,7% (часто биомасса)", "2021", "WDI", WDI_REN),
        F("Mining vs сеть", "Валюта — mining; электрификация населения отстаёт от ресурсного потенциала", "2024–2025"),
        F("Закрытость статистики", "После снятия санкций СБ ООН (2018) открытый ВТС/energy срез всё ещё скуден", "2018–2025", url=UNSC),
    ],
    buyers=[Actor("Китай / др. (mining)", "покупатели руд/концентратов", "low"), Actor("Внутренний рынок", "электроэнергия", "medium")],
    suppliers=[Actor("Импорт топлива", "дизель/мазут для ТЭС", "medium"), Actor("Mining operators", "энергоспрос анклавов", "medium")],
    projects=[
        Proj("Порты Massawa / Assab — энергологистика", "действует", "узкое место импорта топлива"),
        Proj("Электрификация вне Асмэры", "медленно", "низкая прозрачность прогресса"),
    ],
    infrastructure="Порты Massawa/Assab — bottleneck импорта топлива; нацсеть ограничена; mining-сайты часто на автономной генерации.",
    redFlags=["Крайне низкая прозрачность закупок ВВТ и энергии", "Исторические санкции сняты, закрытость сохраняется"],
    dataLevel="partial",
)

D(
    "COM",
    interesting=[
        F("Доступ к электроэнергии", "91,7%", "2024", "WDI — высоко для островов, но качество сети слабое", WDI_ELEC),
        F("Топливо в импорте", "10,2%", "2023", "WDI", WDI_FUEL),
        F("Три энергоострова", "Нгазиджа / Ндзуани / Мвали — почти автономные дизельные системы", "2024–2025"),
        F("Нефть/газ", "Нет добычи; 100% зависимость от импортного топлива для ТЭС", "2024", url=EIA),
    ],
    buyers=[Actor("Бытовые/госсектор трёх островов", "электроэнергия", "high")],
    suppliers=[Actor("Импортёры нефтепродуктов", "дизель для ТЭС", "high"), Actor("Операторы островных сетей", "генерация", "medium")],
    projects=[
        Proj("Островные солнечные/гибридные мини-сети", "расширение", "снижение дизельной зависимости"),
        Proj("Межостровная логистика топлива", "хронический риск", "штормы = перебои"),
    ],
    infrastructure="Нет единого грида; каждый остров — свой ТЭС/склад топлива. Logistics bottleneck: морской импорт нефтепродуктов.",
    dataLevel="partial",
)

D(
    "STP",
    interesting=[
        F("Доступ к электроэнергии", "77,7%", "2024", "WDI", WDI_ELEC),
        F("Топливо в импорте", "29,3%", "2023", "WDI", WDI_FUEL),
        F("Шельф без потока", "ГРР с GNQ обсуждалась; промышленной добычи нет", "2024", url=EIA),
        F("Дизель-реальность", "Островная генерация на импорте при «нефтяной мечте» шельфа", "2024–2025"),
    ],
    buyers=[Actor("Столица и туризм", "электроспрос", "medium")],
    suppliers=[Actor("Импорт нефтепродуктов", "ТЭС", "high"), Actor("EMAE / utility", "сеть", "medium")],
    projects=[
        Proj("ВИЭ (солнце) для снижения дизеля", "в развитии", "донорские/нац. планы"),
        Proj("Шельфовая ГРР", "без текущей добычи", "не путать лицензии с баррелями"),
    ],
    infrastructure="Малые ТЭС + склады топлива в порту — single logistics chain; нет трубопроводов.",
    dataLevel="partial",
)

D(
    "DJI",
    interesting=[
        F("Доступ к электроэнергии", "69,2%", "2024", "WDI", WDI_ELEC),
        F("Импорт из Эфиопии", "Линия Eth–Dji — критический внешний источник электроэнергии", "2024–2025"),
        F("Базы ≠ баррели", "США/Франция/Китай и др. базы создают спрос на топливо/охрану, не добычу", "2024–2025"),
        F("Топливо в импорте", "7,9%", "2023", "WDI — бункеровка/порт искажает картину", WDI_FUEL),
    ],
    buyers=[Actor("Порт / бункеровка", "нефтепродукты", "high"), Actor("Военные базы / госсектор", "электро + топливо", "medium")],
    suppliers=[Actor("Эфиопия (электроимпорт)", "гидролиния", "high"), Actor("Импорт топлива морем", "ТЭС/бункеровка", "high")],
    projects=[
        Proj("Ethiopia–Djibouti power interconnection", "действует", "зависимость от эфиопской гидро"),
        Proj("Порт Doraleh / бункеровка", "действует", "логистический якорь"),
        Proj("Геотермальные перспективы", "ранняя стадия", "с оговоркой по FID"),
    ],
    infrastructure="Bottleneck: зависимость от эфиопского электроимпорта и морского топлива; внутренняя генерация ограничена.",
    redFlags=["Геополитика баз влияет на энергобезопасность", "Нет milex в WDI"],
    dataLevel="partial",
)

D(
    "GNB",
    interesting=[
        F("Доступ к электроэнергии", "43,7%", "2024", "WDI", WDI_ELEC),
        F("ВИЭ в потреблении", "87,4% (биомасса)", "2022", "WDI", WDI_REN),
        F("Milex", "≈$23 млн", "2024", "SIPRI via WDI", WDI_MIL),
        F("Кешью vs киловатт", "Экспорт кешью даёт валюту; сеть вне Бисау слабая", "2024–2025"),
    ],
    buyers=[Actor("Экспортёры кешью / городской спрос", "валюта vs электро", "medium")],
    suppliers=[Actor("Импорт дизеля", "городская генерация", "high"), Actor("EAGB / utility", "сеть", "medium")],
    projects=[
        Proj("Электрификация Бисау и вторичных городов", "медленно", "донорская поддержка с перебоями"),
        Proj("Стабилизация сектора безопасности", "волатильно", "частые перевороты"),
    ],
    infrastructure="Слабая сеть; импорт топлива через порт Бисау — bottleneck при политической нестабильности.",
    redFlags=["Частые перевороты бьют по энергопроектам и закупкам"],
    dataLevel="partial",
)

D(
    "LSO",
    interesting=[
        F("Доступ к электроэнергии", "60,6%", "2024", "WDI", WDI_ELEC),
        F("Топливо в импорте", "15,3%", "2024", "WDI", WDI_FUEL),
        F("LHDA / вода в ЮАР", "Lesotho Highlands — экспорт воды и гидроэффекта важнее нефти", "2024–2025"),
        F("Зависимость от Eskom/SAPP", "Киловатт-час часто южноафриканский", "2024"),
    ],
    buyers=[Actor("ЮАР (вода/энергия LHDA)", "стратегический покупатель", "high"), Actor("Внутренний рынок", "электро", "medium")],
    suppliers=[Actor("SAPP / Eskom-контекст", "импорт электроэнергии", "high"), Actor("LHDA гидро", "собственная генерация", "high")],
    projects=[
        Proj("Lesotho Highlands Water Project (фазы)", "действует / расширения", "вода+энергия"),
        Proj("Снижение зависимости от импорта SAPP", "в повестке", "ВИЭ/гидро"),
    ],
    infrastructure="Bottleneck: зависимость от ЮАР по сети/логистике топлива; LHDA — единственный крупный энергоактив.",
    dataLevel="partial",
)

D(
    "SLE",
    interesting=[
        F("Доступ к электроэнергии", "39,2%", "2024", "WDI", WDI_ELEC),
        F("ВИЭ в потреблении", "71,6%", "2022", "WDI", WDI_REN),
        F("Milex", "≈$51 млн", "2024", "SIPRI via WDI", WDI_MIL),
        F("Mining dual energy", "Рудники требуют мегаватты, которых нет у домохозяйств", "2024–2025"),
    ],
    buyers=[Actor("Mining (железо/рутил/алмазы)", "энергоспрос анклавов", "high"), Actor("Фритаун", "городская нагрузка", "medium")],
    suppliers=[Actor("Импорт топлива", "дизель", "high"), Actor("Гидро/ТЭС EDSA", "генерация", "medium")],
    projects=[
        Proj("Bumbuna hydro (legacy) + расширения", "действует с ограничениями", "сезонный риск"),
        Proj("Mining power PPAs", "точечно", "off-grid/isolated"),
    ],
    infrastructure="Bottleneck: слабая нацсеть vs mining load; порт Фритаун — топливный вход.",
    dataLevel="partial",
)

D(
    "SWZ",
    interesting=[
        F("Доступ к электроэнергии", WB.get("SWZ", {}).get("EG.ELC.ACCS.ZS", {}).get("value") and f"{WB['SWZ']['EG.ELC.ACCS.ZS']['value']:.1f}%".replace(".", ",") or "см. WDI", str(WB.get("SWZ", {}).get("EG.ELC.ACCS.ZS", {}).get("year", "2024")), "WDI", WDI_ELEC),
        F("Орбита Eskom", "Энергосистема плотно связана с ЮАР/SAPP", "2024–2025"),
        F("Нет углеводородов", "0 промышленной добычи нефти/газа", "2024", url=EIA),
        F("Milex", "см. WDI MS.MIL.XPND.CD", "2024", url=WDI_MIL),
    ],
    buyers=[Actor("Промышленность/сахар", "нагрузка", "medium")],
    suppliers=[Actor("SAPP / ЮАР", "импорт электроэнергии", "high"), Actor("Локальная гидро/уголь (ограниченно)", "генерация", "medium")],
    projects=[Proj("Импорт из SAPP", "критическая зависимость", "перебои Eskom = риск")],
    infrastructure="Bottleneck: трансграничная зависимость от южноафриканской сети и топлива.",
    dataLevel="partial",
)

D(
    "BEN",
    interesting=[
        F("Доступ к электроэнергии", "см. WDI", str(WB.get("BEN", {}).get("EG.ELC.ACCS.ZS", {}).get("year", "2024")), "WDI", WDI_ELEC) if "EG.ELC.ACCS.ZS" in WB.get("BEN", {}) else F("Электро", "умеренный доступ; импорт региональный", "2024"),
        F("Порт Котону", "Транзит топлива и товаров важнее собственной добычи", "2024–2025"),
        F("WAGP-контекст", "Региональный газ/электроимпорт — качественно", "2024"),
        F("Нефть", "Нет значимой промышленной добычи", "2024", url=EIA),
    ],
    buyers=[Actor("Реэкспортёры / внутренний рынок", "топливо через Котону", "high")],
    suppliers=[Actor("Импорт топлива/электро (WAPP)", "энергобаланс", "high"), Actor("SBEE", "utility", "medium")],
    projects=[
        Proj("Порт Котону — топливный хаб", "действует", "логистический якорь"),
        Proj("WAPP interconnections", "развитие", "импорт/обмен"),
    ],
    infrastructure="Bottleneck: зависимость от импорта через Котону и региональных связей WAPP; своей нефти нет.",
    dataLevel="partial",
)

D(
    "BWA",
    interesting=[
        F("Доступ к электроэнергии", f"{WB['BWA']['EG.ELC.ACCS.ZS']['value']:.1f}%".replace(".", ",") if "EG.ELC.ACCS.ZS" in WB.get("BWA", {}) else "см. WDI", str(WB.get("BWA", {}).get("EG.ELC.ACCS.ZS", {}).get("year", "2024")), "WDI", WDI_ELEC),
        F("Алмазы, не баррели", "Фиск и экспорт — mining (Debswana и др.)", "2024–2025"),
        F("Уголь + SAPP", "Генерация на угле и импорт из региона", "2024"),
        F("Нет нефти", "0 промышленной добычи", "2024", url=EIA),
    ],
    buyers=[Actor("Debswana / mining", "крупный энергопотребитель", "high"), Actor("Городской спрос", "электро", "medium")],
    suppliers=[Actor("Morupule / угольные ТЭС", "базовая генерация", "high"), Actor("SAPP импорт", "баланс", "medium")],
    projects=[
        Proj("Morupule power", "действует", "угольный якорь"),
        Proj("ВИЭ auctions / solar", "расширение", "диверсификация от угля"),
    ],
    infrastructure="Bottleneck: угольная концентрация + зависимость от SAPP при пиках; нет нефтегазовой инфры.",
    dataLevel="partial",
)

D(
    "CPV",
    interesting=[
        F("Доступ к электроэнергии", f"{WB['CPV']['EG.ELC.ACCS.ZS']['value']:.1f}%".replace(".", ",") if "EG.ELC.ACCS.ZS" in WB.get("CPV", {}) else "высокий", "2024", "WDI", WDI_ELEC),
        F("Топливо в импорте", f"{WB['CPV']['TM.VAL.FUEL.ZS.UN']['value']:.1f}%".replace(".", ",") if "TM.VAL.FUEL.ZS.UN" in WB.get("CPV", {}) else "высокий", "2023–2024", "WDI", WDI_FUEL),
        F("Ветер/солнце", "Один из лидеров Африки по доле ветра в генерации (качественно)", "2024–2025"),
        F("Milex", f"≈${round(WB['CPV']['MS.MIL.XPND.CD']['value']/1e6)} млн" if "MS.MIL.XPND.CD" in WB.get("CPV", {}) else "малый", "2024", "WDI", WDI_MIL),
    ],
    buyers=[Actor("Туризм / острова", "электроспрос", "high")],
    suppliers=[Actor("Electra / ВИЭ IPPs", "генерация", "high"), Actor("Импорт топлива", "резервные ТЭС", "high")],
    projects=[
        Proj("Ветропарки / solar + storage", "расширение", "снижение дизеля"),
        Proj("Межостровные кабели/автономия", "по островам", "логистика топлива"),
    ],
    infrastructure="Островные гриды; bottleneck — морской импорт топлива для backup при штиле/ночи.",
    dataLevel="partial",
)

D(
    "GIN",
    interesting=[
        F("Доступ к электроэнергии", f"{WB['GIN']['EG.ELC.ACCS.ZS']['value']:.1f}%".replace(".", ",") if "EG.ELC.ACCS.ZS" in WB.get("GIN", {}) else "низкий", "2024", "WDI", WDI_ELEC),
        F("Бокситы", "Мировой класс добычи; энергоспрос растёт быстрее сети", "2024–2025", url=USGS),
        F("Simandou", "Железорудный мегапроект — трансформационный энергоспрос", "2024–2026"),
        F("Нефть", "Нет значимой добычи", "2024", url=EIA),
    ],
    buyers=[Actor("Бокситовые/глинозёмные комплексы", "крупный спрос", "high"), Actor("Simandou (будущий)", "энерго+ж/д", "medium")],
    suppliers=[Actor("Гидро (Kaleta/Souapiti и др.)", "база", "high"), Actor("Импорт топлива для mining", "дизель", "medium")],
    projects=[
        Proj("Souapiti / Kaleta hydro", "действует", "гидроякорь"),
        Proj("Simandou rail/port/power", "строительство", "ключ к экспорту железа"),
    ],
    infrastructure="Bottleneck: гидросезонность + нехватка сети до mining belt; порты бокситов перегружены логистикой.",
    dataLevel="partial",
)

D(
    "GMB",
    interesting=[
        F("Доступ к электроэнергии", f"{WB['GMB']['EG.ELC.ACCS.ZS']['value']:.1f}%".replace(".", ",") if "EG.ELC.ACCS.ZS" in WB.get("GMB", {}) else "см. WDI", "2024", "WDI", WDI_ELEC),
        F("Дизель-Банжул", "Вся энергетика умещается в логистику импортного дизеля", "2024–2025"),
        F("OMVG / региональные связи", "Потенциал импорта гидро из региона — качественно", "2024–2025"),
        F("Нефть", "Нет добычи", "2024", url=EIA),
    ],
    buyers=[Actor("Банжул / госсектор", "спрос", "high")],
    suppliers=[Actor("NAWEC", "utility/дизель", "high"), Actor("Импорт топлива", "через порт", "high")],
    projects=[
        Proj("NAWEC rehab / ВИЭ", "в процессе", "доноры"),
        Proj("OMVG interconnection", "региональный трек", "снижение дизеля"),
    ],
    infrastructure="Bottleneck: единственный порт/склады топлива; слабая сеть вне столицы.",
    dataLevel="partial",
)

D(
    "LBR",
    interesting=[
        F("Доступ к электроэнергии", f"{WB['LBR']['EG.ELC.ACCS.ZS']['value']:.1f}%".replace(".", ",") if "EG.ELC.ACCS.ZS" in WB.get("LBR", {}) else "низкий", "2024", "WDI", WDI_ELEC),
        F("Топливо в импорте", f"{WB['LBR']['TM.VAL.FUEL.ZS.UN']['value']:.1f}%".replace(".", ",") if "TM.VAL.FUEL.ZS.UN" in WB.get("LBR", {}) else "высокий", "2023–2024", "WDI", WDI_FUEL),
        F("Шельф без индустрии", "Исторические попытки ГРР не дали текущего потока", "2024", url=EIA),
        F("Mining power", "Железо/золото — точечный спрос при слабой нацсети", "2024–2025"),
    ],
    buyers=[Actor("Mining", "автономная генерация", "medium"), Actor("Монровия", "LEC спрос", "high")],
    suppliers=[Actor("LEC / дизель IPPs", "городская генерация", "high"), Actor("Импорт топлива", "порт", "high")],
    projects=[
        Proj("Восстановление LEC / Mount Coffee hydro", "частично", "постконфликтное наследие"),
        Proj("Mining captive power", "действует точечно", "off-grid"),
    ],
    infrastructure="Bottleneck: разрушенная/слабая сеть; Монровия на дизеле; mining отдельно.",
    dataLevel="partial",
)

D(
    "MUS",
    interesting=[
        F("Доступ к электроэнергии", f"{WB['MUS']['EG.ELC.ACCS.ZS']['value']:.1f}%".replace(".", ",") if "EG.ELC.ACCS.ZS" in WB.get("MUS", {}) else "~100%", "2024", "WDI", WDI_ELEC),
        F("Импорт топлива", "Нулевая добыча при почти полной электрификации", "2024–2025"),
        F("Уголь/багасса/ВИЭ", "Смешанный парк; курс на снижение угля", "2024–2025"),
        F("Milex", "малый островной бюджет — см. WDI", "2024", url=WDI_MIL),
    ],
    buyers=[Actor("Промышленность/туризм", "стабильный спрос", "high")],
    suppliers=[Actor("CEB / IPPs", "генерация", "high"), Actor("Импорт угля и нефтепродуктов", "база", "high")],
    projects=[
        Proj("Renewable energy roadmap / solar+wind", "реализация", "снижение импорта топлива"),
        Proj("Угольные ТЭС — постепенный phase-down", "в политике", "с оговоркой сроков"),
    ],
    infrastructure="Единый островной грид; bottleneck — 100% импорт топлива/угля через порт Louis.",
    dataLevel="partial",
)

D(
    "TGO",
    interesting=[
        F("Доступ к электроэнергии", f"{WB['TGO']['EG.ELC.ACCS.ZS']['value']:.1f}%".replace(".", ",") if "EG.ELC.ACCS.ZS" in WB.get("TGO", {}) else "см. WDI", "2024", "WDI", WDI_ELEC),
        F("Ломе-хаб", "Контейнеры и топливо транзита важнее своих баррелей (их нет)", "2024–2025"),
        F("Фосфаты", "Якорь экспорта", "2024", url=USGS),
        F("WAPP", "Импорт/обмен электроэнергии в регионе", "2024"),
    ],
    buyers=[Actor("Фосфатный сектор", "энергоспрос", "medium"), Actor("Порт Ломе / реэкспорт", "топливная логистика", "high")],
    suppliers=[Actor("CEET / WAPP", "электро", "high"), Actor("Импорт топлива", "порт", "high")],
    projects=[
        Proj("Порт Ломе — региональный хаб", "действует", "транзит"),
        Proj("WAPP links", "развитие", "баланс мощности"),
    ],
    infrastructure="Bottleneck: зависимость от импорта топлива/электро при роли транзитного хаба.",
    dataLevel="partial",
)

D(
    "MDG",
    interesting=[
        F("Доступ к электроэнергии", f"{WB['MDG']['EG.ELC.ACCS.ZS']['value']:.1f}%".replace(".", ",") if "EG.ELC.ACCS.ZS" in WB.get("MDG", {}) else "низкий", "2024", "WDI", WDI_ELEC),
        F("Биомасса в быту", "Высокая доля традиционной биомассы при mining-экспорте", "2021–2022", url=WDI_REN),
        F("Никель/кобальт", "Ambatovy и др. — energy-transition minerals", "2024", url=USGS),
        F("Нефть", "Нет значимой промышленной добычи", "2024", url=EIA),
    ],
    buyers=[Actor("Ambatovy / mining", "крупный промышленный спрос", "high"), Actor("Антананариву", "городская сеть", "medium")],
    suppliers=[Actor("JIRAMA", "utility (кризисный)", "medium"), Actor("Импорт топлива", "ТЭС", "high")],
    projects=[
        Proj("Mining captive power", "действует", "анклавы"),
        Proj("Реформа JIRAMA / ВИЭ", "медленно", "доноры"),
    ],
    infrastructure="Bottleneck: слабая нацсеть JIRAMA vs mining load; импорт топлива в порты.",
    dataLevel="partial",
)

D(
    "SOM",
    interesting=[
        F("Доступ к электроэнергии", f"{WB['SOM']['EG.ELC.ACCS.ZS']['value']:.1f}%".replace(".", ",") if "EG.ELC.ACCS.ZS" in WB.get("SOM", {}) else "крайне низкий", "2024", "WDI", WDI_ELEC),
        F("Частные мини-сети", "Города на дизеле/гибридах без единого utility", "2024–2025"),
        F("Эмбарго СБ ООН", "Поставки ВВТ с исключениями — проверять режим", "2024–2025", url=UNSC),
        F("Milex", f"≈${round(WB['SOM']['MS.MIL.XPND.CD']['value']/1e6)} млн" if "MS.MIL.XPND.CD" in WB.get("SOM", {}) else "см. WDI", "2024", url=WDI_MIL),
    ],
    buyers=[Actor("Городские частные операторы", "мини-сети", "medium")],
    suppliers=[Actor("Импорт дизеля", "через порты", "high"), Actor("Частные IPPs", "генерация", "medium")],
    projects=[
        Proj("Private mini-grids (Mogadishu и др.)", "расширение", "рынок без классического utility"),
        Proj("Федеральная электрификация", "фрагментирована", "штаты отдельно"),
    ],
    infrastructure="Bottleneck: нет единой сети; логистика топлива = security risk; порты — точки входа.",
    redFlags=["Эмбарго СБ ООН на оружие (с исключениями)", "Al-Shabaab / security → энергия"],
    dataLevel="partial",
)

D(
    "SYC",
    interesting=[
        F("Доступ к электроэнергии", f"{WB['SYC']['EG.ELC.ACCS.ZS']['value']:.1f}%".replace(".", ",") if "EG.ELC.ACCS.ZS" in WB.get("SYC", {}) else "высокий", "2024", "WDI", WDI_ELEC),
        F("Импорт топлива", "Высокий доход при нулевой добыче", "2024–2025"),
        F("ВИЭ стратегия", "Солнце/ветер для снижения импорта", "2024–2025"),
        F("Морская безопасность", "Патруль ИЭЗ важнее сухопутного ВТС", "2024–2025"),
    ],
    buyers=[Actor("Туризм / услуги", "спрос", "high")],
    suppliers=[Actor("PUC / IPPs", "генерация", "high"), Actor("Импорт нефтепродуктов", "база", "high")],
    projects=[
        Proj("Solar/wind + storage", "реализация", "снижение дизеля"),
        Proj("Береговая охрана / maritime domain awareness", "приоритет безопасности", "не классический ВТС-импорт"),
    ],
    infrastructure="Островной грид; bottleneck — 100% импорт топлива.",
    dataLevel="partial",
)

D(
    "BFA",
    interesting=[
        F("Доступ к электроэнергии", f"{WB['BFA']['EG.ELC.ACCS.ZS']['value']:.1f}%".replace(".", ",") if "EG.ELC.ACCS.ZS" in WB.get("BFA", {}) else "низкий", "2024", "WDI", WDI_ELEC),
        F("Золото", "Ключевой экспорт при отсутствии нефти", "2024–2025", url=USGS),
        F("Топливная логистика = security", "Бензовозы — стратегический актив Сахеля", "2024–2025"),
        F("Разворот ВТС", "После 2022 — РФ/Турция в поставках (качественно)", "2022–2025", url=SIPRI),
    ],
    buyers=[Actor("Золотодобыча", "captive power", "high"), Actor("Уагадугу", "сеть", "medium")],
    suppliers=[Actor("SONABEL", "utility", "medium"), Actor("Импорт топлива по коридорам", "критический", "high")],
    projects=[
        Proj("Solar parks / дизель-гибриды", "расширение", "снижение импорта"),
        Proj("Охрана топливных коридоров", "ongoing", "security bottleneck"),
    ],
    infrastructure="Bottleneck: сухопутный импорт топлива через соседей при security-риске; нет портов.",
    redFlags=["Переходный период / Alliance of Sahel States", "Высокий риск diversion топлива и ВВТ"],
    dataLevel="partial",
)

D(
    "MLI",
    interesting=[
        F("Доступ к электроэнергии", f"{WB['MLI']['EG.ELC.ACCS.ZS']['value']:.1f}%".replace(".", ",") if "EG.ELC.ACCS.ZS" in WB.get("MLI", {}) else "низкий", "2024", "WDI", WDI_ELEC),
        F("Золото", "Якорь экспорта", "2024", url=USGS),
        F("Импорт топлива", "Логистика через соседей = стратегический риск", "2024–2025"),
        F("ВТС-разворот", "РФ/БПЛА после ухода Франции — с оговоркой", "2021–2025", url=SIPRI),
    ],
    buyers=[Actor("Золотые рудники", "энергоспрос", "high")],
    suppliers=[Actor("EDM", "utility", "medium"), Actor("Импорт топлива", "коридоры", "high")],
    projects=[
        Proj("Гидро/солнечные проекты", "частично", "доноры/Китай"),
        Proj("Топливные коридоры", "волатильны", "security"),
    ],
    infrastructure="Bottleneck: landlocked импорт топлива; сеть слабая вне Бамако.",
    redFlags=["Активный конфликт / переход", "Санкционные риски поставщиков"],
    dataLevel="partial",
)

D(
    "NER",
    interesting=[
        F("Доступ к электроэнергии", f"{WB['NER']['EG.ELC.ACCS.ZS']['value']:.1f}%".replace(".", ",") if "EG.ELC.ACCS.ZS" in WB.get("NER", {}) else "очень низкий", "2024", "WDI", WDI_ELEC),
        F("Уран", "Стратегический экспорт (Orano/открытые)", "2024", url=USGS),
        F("Нефть Агадем", "Малая добыча; экспорт через Бенин — волатилен", "2023–2025"),
        F("Переворот 2023", "Перестройка партнёров ВТС и энергокоридоров", "2023–2025"),
    ],
    buyers=[Actor("Урановые рудники", "энергоспрос", "high"), Actor("Китай/глобальные покупатели урана", "экспорт", "high")],
    suppliers=[Actor("NIGELEC", "utility", "medium"), Actor("Импорт топлива/электро", "критический", "high")],
    projects=[
        Proj("Урановые операции (Arlit/и др.)", "действуют с перестройкой", "после 2023"),
        Proj("Нефтепровод на Бенин", "статус с оговоркой", "перебои"),
    ],
    infrastructure="Bottleneck: landlocked; урановые анклавы vs почти отсутствующая электрификация населения; трубопроводный риск.",
    redFlags=["Переворот 2023 — лицензии/санкции", "Уран как геоэкономический рычаг"],
    dataLevel="partial",
)

D(
    "MWI",
    interesting=[
        F("Засуха = блэкаут", "Гидро на Шире делает энергетику заложником уровня воды", "2023–2025"),
        F("Доступ к электроэнергии", f"{WB['MWI']['EG.ELC.ACCS.ZS']['value']:.1f}%".replace(".", ",") if "EG.ELC.ACCS.ZS" in WB.get("MWI", {}) else "низкий", "2024", "WDI", WDI_ELEC),
        F("Импорт топлива", "Полная зависимость при нулевой нефти", "2024", url=EIA),
        F("SAPP", "Возможности импорта ограничены инфраструктурой", "2024–2025"),
    ],
    buyers=[Actor("Городской спрос / агропереработка", "нагрузка", "medium")],
    suppliers=[Actor("ESCOM", "гидро", "high"), Actor("Импорт топлива", "дизель backup", "high")],
    projects=[
        Proj("Kapichira / Shire cascade", "действует", "гидрозависимость"),
        Proj("Solar + regional imports", "в повестке", "снижение засушливого риска"),
    ],
    infrastructure="Bottleneck: гидросезонность Шире; landlocked топливная логистика.",
    dataLevel="partial",
)

D(
    "BDI",
    interesting=[
        F("Доступ к электроэнергии", f"{WB['BDI']['EG.ELC.ACCS.ZS']['value']:.1f}%".replace(".", ",") if "EG.ELC.ACCS.ZS" in WB.get("BDI", {}) else "низкий", "2024", "WDI", WDI_ELEC),
        F("Импорт топлива", "Критичен для столицы", "2024"),
        F("Региональные связи", "Импорт электро/топлива из соседей ВКВ", "2024–2025"),
        F("Нет нефти", "0 промышленной добычи", "2024", url=EIA),
    ],
    buyers=[Actor("Бужумбура", "спрос", "high")],
    suppliers=[Actor("REGIDESO", "utility", "medium"), Actor("Импорт топлива", "коридоры", "high")],
    projects=[
        Proj("Гидро/региональные interconnections", "частично", "дефицит мощности"),
        Proj("Солнечные мини-сети", "рост", "off-grid"),
    ],
    infrastructure="Bottleneck: landlocked импорт топлива; дефицит генерации.",
    dataLevel="partial",
)

D(
    "CAF",
    interesting=[
        F("0 kb/d нефти", "EIA: нет промышленной добычи — факт, не пробел", "2024", url=EIA),
        F("Доступ 18,2%", "Один из худших в Африке", "2024", url=WDI_ELEC),
        F("Гидро ~96% генерации", "При этом домохозяйства без сети", "2024", "IRENA/открытые"),
        F("Fuel import ~26%", "Банги на импортном топливе", "2024", url=WDI_FUEL),
    ],
    buyers=[Actor("Банги / госсектор", "дизель-спрос", "high")],
    suppliers=[Actor("Импорт топлива (коридоры)", "критический", "high"), Actor("Гидростанции", "база генерации", "medium")],
    projects=[
        Proj("Гидро + дизель Банги", "хронический дефицит", "логистика топлива"),
        Proj("Режим ограничений СБ ООН (ВТС)", "ограничивает легальный рынок", url=UNSC),
    ],
    infrastructure="Bottleneck: любой сбой коридора топлива = блэкаут столицы; нет нефти.",
    dataLevel="partial",
)

D(
    "ZMB",
    interesting=[
        F("Медь", "Главный экспорт; энергоспрос рудников критичен", "2024–2025", url=USGS),
        F("Кариба", "Общий гидроресурс с Зимбабве — засухи бьют по обоим", "2023–2025"),
        F("Доступ к электроэнергии", f"{WB['ZMB']['EG.ELC.ACCS.ZS']['value']:.1f}%".replace(".", ",") if "EG.ELC.ACCS.ZS" in WB.get("ZMB", {}) else "см. WDI", "2024", "WDI", WDI_ELEC),
        F("Нефть", "Нет добычи; импорт топлива", "2024", url=EIA),
    ],
    buyers=[Actor("Медные рудники Copperbelt", "крупнейший спрос", "high"), Actor("SAPP экспорт/импорт", "баланс", "medium")],
    suppliers=[Actor("ZESCO / гидро Кариба и др.", "генерация", "high"), Actor("Импорт топлива", "транспорт/backup", "medium")],
    projects=[
        Proj("Kariba / Kafue hydro", "действует", "засушливый риск"),
        Proj("Solar + mining PPAs", "рост", "стабилизация для рудников"),
    ],
    infrastructure="Bottleneck: гидросезонность Карибы + конкуренция mining за мощность; landlocked топливо.",
    dataLevel="partial",
)

D(
    "ZWE",
    interesting=[
        F("Кариба с Замбией", "Общий гидроякорь и общий риск засухи", "2023–2025"),
        F("Доступ к электроэнергии", f"{WB['ZWE']['EG.ELC.ACCS.ZS']['value']:.1f}%".replace(".", ",") if "EG.ELC.ACCS.ZS" in WB.get("ZWE", {}) else "см. WDI", "2024", "WDI", WDI_ELEC),
        F("Санкции Запада", "Ограничивают западных поставщиков ВВТ", "2000s–2025"),
        F("Нефть", "Нет добычи", "2024", url=EIA),
    ],
    buyers=[Actor("Mining / промышленность", "спрос", "high")],
    suppliers=[Actor("ZESA / Кариба / уголь Hwange", "генерация", "high"), Actor("Импорт топлива", "хронический дефицит валюты", "high")],
    projects=[
        Proj("Hwange expansions", "частично", "уголь"),
        Proj("Kariba", "действует", "общий с ZMB"),
    ],
    infrastructure="Bottleneck: валюта на импорт топлива + гидро/угольный баланс; санкционный фон закупок.",
    redFlags=["Санкции ЕС/США ограничивают западный ВТС", "Валютный кризис → энергодефицит"],
    dataLevel="partial",
)

D(
    "GAB",
    interesting=[
        F("Нефть ~224 kb/d", "4-й производитель SSA (открытые оценки)", "2024", url="https://www.opec.org/"),
        F("Доступ ~95%", "Редкий для ЦАфрики высокий доступ при нефтезависимости", "2024", url=WDI_ELEC),
        F("Logistics", "Терминалы Cap Lopez — экспортный bottleneck/якорь", "2024–2025"),
    ],
    buyers=[Actor("Китай / Азия / Европа", "сырая нефть", "medium", asOf="2023–2024")],
    suppliers=[Actor("Perenco / Assala", "upstream", "high"), Actor("Gabon Oil Company", "госдоля", "medium")],
    projects=[
        Proj("Поддержание зрелых полей", "ongoing", "decline без бурения"),
        Proj("Экспортные терминалы", "действует", "логистика"),
    ],
    infrastructure="Bottleneck: зрелые поля + зависимость бюджета от нефтяного экспорта через ограниченные терминалы.",
)

D(
    "GNQ",
    interesting=[
        F("СПГ Punta Europa", "Монетизация газа при малом внутреннем рынке", "2024"),
        F("Спад без ГРР", "Зрелая добыча требует brownfield", "2024–2025"),
        F("Enclave", "Высокий баррель на человека при малом населении", "2024"),
    ],
    buyers=[Actor("США / Европа / Азия", "нефть и СПГ", "medium")],
    suppliers=[Actor("GEPetrol + IOCs", "upstream/LNG", "high")],
    projects=[
        Proj("EG LNG Punta Europa", "действует", "газ"),
        Proj("Brownfield / новые блоки", "нужны", "удержание добычи"),
    ],
    infrastructure="Bottleneck: Bioko vs Río Muni логистика; СПГ/нефть — enclave без глубокой внутренней сети.",
)

D(
    "MRT",
    interesting=[
        F("GTA LNG", "~2,4 Mt/y Phase 1; first LNG 2025 (проект)", "2025", "BP", "https://www.bp.com/"),
        F("SNIM", "Железная руда кормит бюджет сильнее будущего СПГ (пока)", "2024–2025"),
        F("Logistics", "Рудные порты + FLNG на границе с Сенегалом", "2025"),
    ],
    infrastructure="Bottleneck: слабая внутренняя сеть vs mining; GTA — морской enclave; топливный импорт для рудников.",
)

D(
    "NAM",
    interesting=[
        F("Уран ~12% мира", "Реальный экспорт сегодня", "2024", url=USGS),
        F("Venus/Graff", "Нефтяной опцион, не баррели", "2024–2025"),
        F("Walvis Bay", "Логистический якорь mining и будущей нефти", "2024"),
    ],
    infrastructure="Bottleneck: импорт топлива/электро (SAPP) при mining-нагрузке; будущая нефтеобвязка ещё не построена.",
)


# Priority niche additions (buyers/projects/bottlenecks/flags) — non-destructive
NICHE = {
    "NGA": {
        "infrastructure_add": " Bottleneck: диверсии/theft на трубопроводах дельты и задержки NLNG Train 7.",
        "projects": [Proj("Безопасность потока в дельте", "хронический риск", "ключ к milex и добыче")],
        "redFlags": ["Кражы/диверсии нефти в дельте Нигера"],
    },
    "EGY": {
        "infrastructure_add": " Bottleneck: падение Zohr → импорт СПГ/FSRU и нагрузка на валюту.",
        "buyers": [Actor("Внутренние ТЭС (~80% на газе)", "газ для электро", "high")],
        "redFlags": ["Валютные ограничения на энергоимпорт"],
    },
    "DZA": {
        "infrastructure_add": " Bottleneck: экспорт газа завязан на Transmed/Medgaz и европейский спрос.",
        "buyers": [Actor("Италия (Transmed)", "газ", "high"), Actor("Испания (Medgaz)", "газ", "high")],
    },
    "ZAF": {
        "infrastructure_add": " Bottleneck: Eskom/уголь — надёжность сети; порты угля vs внутренний дефицит.",
        "projects": [Proj("Eskom recovery / unbundling", "ongoing", "системный риск")],
    },
    "AGO": {
        "infrastructure_add": " Bottleneck: концентрация экспорта нефти; СПГ Soyo — отдельный канал.",
        "buyers": [Actor("Китай", "крупный покупатель нефти", "high", asOf="2024")],
    },
    "MAR": {
        "infrastructure_add": " Bottleneck: нет своего газа/нефти мирового класса — импорт энергии + фосфатная логистика.",
        "projects": [Proj("MEG / газовые интерконнекты", "в повестке", "снижение энергоимпорта")],
    },
    "LBY": {
        "infrastructure_add": " Bottleneck: блокады терминалов = мгновенный обрыв экспорта; эмбарго СБ ООН на оружие.",
        "redFlags": ["Эмбарго СБ ООН", "Блокады терминалов"],
    },
    "ETH": {
        "infrastructure_add": " Bottleneck: GERD/гидро vs внутренний доступ; импорт топлива landlocked.",
        "projects": [Proj("GERD", "ввод/наполнение", "ключевой гидроактив")],
    },
    "KEN": {
        "infrastructure_add": " Bottleneck: геотермал Olkaria силён, но нефть Lokichar ещё не в экспорте; топливный импорт через Момбасу.",
        "buyers": [Actor("Kenya Power / промышленность", "электро", "high")],
    },
    "MOZ": {
        "infrastructure_add": " Bottleneck: Cabo Delgado security = условие СПГ Area 1; Coral Sul уже в море.",
        "redFlags": ["Security Cabo Delgado ↔ FID СПГ"],
    },
    "SEN": {
        "infrastructure_add": " Bottleneck: ramp-up Sangomar + GTA при сохраняющемся топливном импорте (~32%).",
    },
    "TUN": {
        "infrastructure_add": " Bottleneck: импорт газа/топлива при скромной добыче; STEG — единая точка отказа инвестиций.",
    },
    "TCD": {
        "infrastructure_add": " Bottleneck: единственный экспортный путь — Chad–Cameroon Pipeline (COTCO).",
        "redFlags": ["Single pipeline failure risk"],
    },
    "CMR": {
        "infrastructure_add": " Bottleneck: транзит чадской нефти через Kribi критичен для соседа и для фиска транзита.",
    },
    "SSD": {
        "infrastructure_add": " Bottleneck: экспорт нефти только через Судан; эмбарго/меры СБ ООН на ВТС.",
        "redFlags": ["Зависимость от суданских труб", "Эмбарго/ограничения СБ ООН"],
    },
    "SDN": {
        "infrastructure_add": " Bottleneck: война разрушила учёт потоков нефти/НПЗ; статистика milex оборвана.",
        "redFlags": ["Активная война SAF/RSF", "Нет надёжного milex 2022–25"],
    },
    "RWA": {
        "infrastructure_add": " Bottleneck: импорт топлива/электро; метан Киву — уникальный, но не классический газ.",
        "redFlags": ["Репутационный риск вокруг ДРК/M23 для поставщиков"],
    },
    "UGA": {
        "infrastructure_add": " Bottleneck: EACOP ещё строится — нефть pre-export; гидробаза электро.",
    },
    "TZA": {
        "infrastructure_add": " Bottleneck: будущий нефтяной транзит EACOP + газ; порты/патруль побережья.",
    },
    "GHA": {
        "infrastructure_add": " Bottleneck: FPSO/газ для ТЭС при сохраняющемся импорте нефтепродуктов.",
    },
    "CIV": {
        "infrastructure_add": " Bottleneck: какао-валюта vs умеренная нефть; ставка на газовую генерацию/WAPP.",
    },
    "COD": {
        # only niche add if missing — never strip VTS
        "infrastructure_add": " Bottleneck: импорт топлива №1 в импорте при mining-экспорте; Inga — потенциал vs текущий дефицит SNEL.",
        "projects": [Proj("Inga I/II + планы Grand Inga", "действует / планы", "гидро для mining и экспорта")],
    },
}


def apply_depth(card: dict, pack: dict):
    e = card.setdefault("energy", {})
    if pack.get("interesting"):
        card["interestingFacts"] = merge_interesting(card.get("interestingFacts"), pack["interesting"])
        # also mirror numeric ones into energy.facts
        e["facts"] = merge_facts(e.get("facts"), [f for f in pack["interesting"] if any(ch.isdigit() for ch in f.get("value", ""))])
    if pack.get("buyers"):
        e["buyers"] = replace_generic_actors(e.get("buyers"), pack["buyers"])
    if pack.get("suppliers"):
        e["suppliers"] = replace_generic_actors(e.get("suppliers"), pack["suppliers"], "suppliers")
    if pack.get("projects"):
        e["keyProjects"] = replace_generic_projects(e.get("keyProjects"), pack["projects"])
    if pack.get("infrastructure"):
        e["infrastructure"] = pack["infrastructure"]
    if pack.get("redFlags"):
        flags = list(card.get("redFlags") or [])
        for f in pack["redFlags"]:
            if f not in flags:
                flags.append(f)
        card["redFlags"] = flags
    if pack.get("caveats"):
        cav = list(card.get("caveats") or [])
        for c in pack["caveats"]:
            if c not in cav:
                cav.append(c)
        card["caveats"] = cav
    if pack.get("dataLevel"):
        # don't downgrade rich; can upgrade minimal->partial
        if card.get("dataLevel") == "minimal" or pack.get("dataLevel") == "minimal":
            if pack["dataLevel"] == "partial" and card.get("dataLevel") == "minimal":
                card["dataLevel"] = "partial"
            elif pack["dataLevel"] == "minimal":
                card["dataLevel"] = "minimal"
    if pack.get("ceiling_note"):
        e["note"] = pack["ceiling_note"]
        e["confidence"] = e.get("confidence") if e.get("confidence") not in (None, "none") else "low"

    # ensure energy decision makers not stub
    dms = e.get("decisionMakers") or []
    if not dms or all(d.get("confidence") == "none" or d.get("name") == "—" for d in dms):
        e["decisionMakers"] = [
            {"name": "Минэнерго / utility", "role": "электросектор", "confidence": "medium", "asOf": "2024–2025"},
            {"name": "Операторы mining/топлива", "role": "спрос/логистика", "confidence": "low", "asOf": "2024–2025"},
        ]

    # economy enrichment light
    econ = card.get("economy") or []
    if len(econ) < 2 and pack.get("interesting"):
        econ = list(econ)
        econ.append({
            "label": "Энергопрофиль",
            "value": pack["interesting"][0]["value"][:120],
            "asOf": pack["interesting"][0].get("asOf", "2024"),
            "sourceUrl": pack["interesting"][0].get("sourceUrl"),
        })
        card["economy"] = econ


def apply_niche(card: dict, pack: dict):
    e = card.setdefault("energy", {})
    if pack.get("infrastructure_add"):
        infra = e.get("infrastructure") or ""
        add = pack["infrastructure_add"].strip()
        if add and add not in infra:
            e["infrastructure"] = (infra + " " + add).strip()
    if pack.get("buyers"):
        e["buyers"] = replace_generic_actors(e.get("buyers"), pack["buyers"])
    if pack.get("projects"):
        e["keyProjects"] = replace_generic_projects(e.get("keyProjects"), pack["projects"])
    if pack.get("redFlags"):
        flags = list(card.get("redFlags") or [])
        for f in pack["redFlags"]:
            if f not in flags:
                flags.append(f)
        card["redFlags"] = flags


def inject_wb_facts(card: dict):
    iso = card["iso3"]
    e = card.setdefault("energy", {})
    extra = []
    for code, label, url, fmt in [
        ("EG.ELC.ACCS.ZS", "Доступ к электроэнергии", WDI_ELEC, "pct"),
        ("TM.VAL.FUEL.ZS.UN", "Топливо в товарном импорте", WDI_FUEL, "pct"),
        ("EG.FEC.RNEW.ZS", "ВИЭ в конечном энергопотреблении", WDI_REN, "pct"),
        ("MS.MIL.XPND.CD", "Военные расходы (SIPRI/WDI)", WDI_MIL, "usd_m"),
    ]:
        f = wb_fact(iso, code, label, url, fmt)
        if f:
            extra.append(f)
    e["facts"] = merge_facts(e.get("facts"), extra)


def main():
    cards = json.loads(COUNTRIES.read_text())
    cod_before = None
    for card in cards:
        if card["iso3"] == "COD":
            cod_before = {
                "needs": len(card.get("marketNeeds") or []),
                "flags": len(card.get("redFlags") or []),
                "suppliers": len(card.get("suppliers") or []),
                "energy_minerals": (card.get("energy") or {}).get("minerals"),
            }

        energy_snap = json.dumps(card.get("energy"), ensure_ascii=False, sort_keys=True) if card["iso3"] == "COD" else None

        inject_wb_facts(card)

        if card["iso3"] in DEPTH:
            apply_depth(card, DEPTH[card["iso3"]])

        if card["iso3"] in NICHE:
            apply_niche(card, NICHE[card["iso3"]])

        if card["iso3"] == "COD":
            # restore any accidental wipe of minerals text etc — compare key VTS
            assert len(card.get("marketNeeds") or []) == cod_before["needs"]
            assert len(card.get("suppliers") or []) >= cod_before["suppliers"]
            # energy may gain infrastructure_add and projects — minerals must remain
            assert card["energy"].get("minerals") == cod_before["energy_minerals"]

        # sources bump
        src = list(card.get("sources") or [])
        for s in ["World Bank WDI", "открытые отраслевые обзоры (этап 4)"]:
            if s not in src:
                src.append(s)
        card["sources"] = src

    COUNTRIES.write_text(json.dumps(cards, ensure_ascii=False, indent=2) + "\n")
    print("updated", len(cards), "COD needs", cod_before)


if __name__ == "__main__":
    main()

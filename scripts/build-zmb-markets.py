#!/usr/bin/env python3
"""Refresh the free civil markets. Python 3, no keys or third-party packages.

python3 scripts/build-zmb-markets.py          # verify the published tables
python3 scripts/build-zmb-markets.py --write  # regenerate, inspect the diff before release

Source: UN Comtrade. Annual imports reported by each country, original HS 2022.
Only aggregate results are published. No downloads run at app build or page load.
"""

import argparse
import json
import math
import time
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import urlopen

CONTENT = Path(__file__).resolve().parents[1] / "src" / "content"
ENDPOINT = "https://comtradeapi.un.org/public/v1/preview/C/A/HS"
LAST = 2025
# Earlier Zambia series use H5. DR Congo uses H4 in 2023. Never splice editions.
DEMO = ("401110", "841370", "842121", "841850", "843780")
# Partner codes are UN Comtrade codes, not necessarily ISO 3166 numeric codes.
NAMES = {
    56: "Бельгия", 156: "Китай", 251: "Франция", 404: "Кения", 442: "Люксембург",
    454: "Малави", 620: "Португалия", 699: "Индия", 710: "ЮАР", 752: "Швеция",
    764: "Таиланд", 784: "ОАЭ", 792: "Турция", 800: "Уганда",
    826: "Великобритания", 834: "Танзания", 842: "США",
}
# Name, segment, scope of the code and one commercial validation step.
MARKETS = {
    "340250": ("Моющие средства в розничной упаковке", "Бытовая химия",
        "Код объединяет несколько видов средств для стирки, мытья и чистки в розничной упаковке.",
        "Сравните цену одной дозы с местными марками и запросите у сети продажи по видам упаковки."),
    "841850": ("Холодильные витрины и шкафы", "Холодовая цепь",
        "Торговое оборудование со встроенным охлаждением или заморозкой. Холодильные склады учитываются отдельно.",
        "Сопоставьте энергопотребление витрин и стоимость сервиса с оборотом охлаждённой продукции в магазине."),
    "841370": ("Центробежные насосы", "Водоснабжение",
        "В один код попадают насосы разной производительности для нескольких отраслей.",
        "Уточните требуемые расход и напор, наличие местного сервиса и годовые затраты на электроэнергию."),
    "842121": ("Фильтрация и очистка воды", "Водоснабжение",
        "Включены бытовые и промышленные установки разной производительности.",
        "Запросите анализ исходной воды, расход в кубометрах и цену замены фильтрующих материалов."),
    "842482": ("Оборудование для полива и разбрызгивания", "Сельское хозяйство",
        "Категория охватывает сельскохозяйственные и садоводческие устройства разного назначения.",
        "Сверьте площадь полива, сезонную доступность воды и затраты на подачу воды на гектар."),
    "843351": ("Зерноуборочные комбайны", "Сельское хозяйство",
        "Даже несколько крупных закупок меняют годовой итог. Масса техники не отражает число машин.",
        "Подтвердите площадь под уборку по договорам, сроки сезона и стоимость простоя перед расчётом аренды."),
    "843710": ("Очистка и сортировка зерна и семян", "Переработка",
        "Включены машины для очистки, сортировки и калибровки семян, зерна и сухих бобовых.",
        "Сверьте загрузку сортировочной линии по месяцам и премию за качество в договорах с покупателями."),
    "843780": ("Мукомольное и крупяное оборудование", "Переработка",
        "Код охватывает оборудование для помола и обработки зерна и сухих бобовых. Крупная установка может изменить итог года.",
        "Уточните фактическую загрузку мельниц, доступность зерна и объём законтрактованного сбыта муки."),
    "854143": ("Солнечные модули и панели", "Энергетика",
        "Код охватывает фотоэлементы, собранные в панели или модули. Мощность в ваттах по массе определить нельзя.",
        "Сравните предложения по цене за ватт, гарантии, стоимости монтажа и ожидаемой выработке на площадке."),
    "630533": ("Мешки из полимерных полос", "Упаковка",
        "Упаковочные мешки из полос полиэтилена или полипропилена. Изменение плотности ткани влияет на массу партии.",
        "Сравните цену на тысячу мешков одинаковой вместимости, плотности и прочности с предложениями местных фабрик."),
    "401110": ("Шины для легковых автомобилей", "Автотовары",
        "Учтены новые пневматические шины для легковых автомобилей. Стоимость зависит от типоразмера и марки.",
        "Сверьте продажи дилеров по типоразмерам, сезонность, гарантийные расходы и скорость оборота запасов."),
    "843420": ("Молочное оборудование", "Переработка",
        "Учтены машины для переработки молока. Доильные установки входят в другой код.",
        "Подтвердите суточный объём поставок молока, затраты на охлаждение и загрузку линии в низкий сезон."),
}

TYPE = """export type CivilMarket = {
  hs: string
  name: string
  sector: string
  series: { year: number; usd: number; kg: number | null; estimated: boolean }[]
  partners: { name: string; share: number }[]
  supplierCount: number | null
  hhi: number | null
  note: string
  check: string
  url: string
  partnerUrl: string
  seriesUrl?: string
}"""
HEADER = """// Source: UN Comtrade. Импорт CIF в текущих USD, HS 2022. См. scripts/build-zmb-markets.py.
// Доли и HHI относятся ко всем статистическим партнёрам последнего года, включая прочие территории.
// В списке показаны только три ведущие страны. estimated относится к массе нетто, kg = null при отсутствии.
"""


def url(reporter, year, codes, partners=False):
    scope = "" if partners else "partnerCode=0&"
    return (f"{ENDPOINT}?period={year}&reporterCode={reporter}&flowCode=M&"
            f"{scope}partner2Code=0&cmdCode={','.join(codes)}&customsCode=C00&motCode=0&maxRecords=500")


def download(address):
    for attempt in range(3):
        try:
            with urlopen(address, timeout=60) as stream:
                return json.load(stream)
        except HTTPError as exc:
            if exc.code != 429 or attempt == 2:
                raise
            time.sleep(int(exc.headers.get("Retry-After", "60")))


def unpack(payload, reporter, year, codes):
    rows = payload.get("data", [])
    if not rows or len(rows) != payload.get("count") or len(rows) >= 500:
        raise ValueError(f"{reporter}/{year}: missing or possibly truncated API response")
    grouped = {code: {} for code in codes}
    for row in rows:
        code, partner = row["cmdCode"], row["partnerCode"]
        if (row["reporterCode"] != reporter or row["refYear"] != year
                or row["flowCode"] != "M" or row["classificationCode"] != "H6"
                or not row["isOriginalClassification"] or row["customsCode"] != "C00"
                or row["partner2Code"] or row["motCode"] or row["freqCode"] != "A"
                or not isinstance(partner, int) or partner in grouped[code]
                or not math.isfinite(row["primaryValue"]) or row["primaryValue"] <= 0
                or row["primaryValue"] != row["cifvalue"]):
            raise ValueError(f"{reporter}/{year}/{code}/{partner}: invalid or duplicate record")
        grouped[code][partner] = row
    if any(0 not in values for values in grouped.values()):
        raise ValueError(f"{reporter}/{year}: missing World total")
    return grouped


def build(reporter, first, codes, fetch=download):
    annual = {}
    for year in range(first, LAST + 1):
        # One period per preview. Partition the partner matrix below the 500-row limit.
        annual[year] = {}
        size = 5 if year == LAST else len(codes)
        for start in range(0, len(codes), size):
            group = codes[start:start + size]
            rows = fetch(url(reporter, year, group, year == LAST))
            annual[year].update(unpack(rows, reporter, year, group))
    markets = []
    for code in codes:
        name, sector, note, check = MARKETS[code]
        series = []
        for year, by_code in annual.items():
            row = by_code[code][0]
            weight = row["netWgt"]
            series.append(dict(year=year, usd=row["primaryValue"],
                               kg=weight if weight and weight > 0 else None,
                               estimated=bool(row["isNetWgtEstimated"])))
        latest = annual[LAST][code]
        total = latest[0]["primaryValue"]
        partners = {k: row["primaryValue"] for k, row in latest.items() if k != 0}
        if len(partners) < 3 or abs(math.fsum(partners.values()) - total) > .01:
            raise ValueError(f"{reporter}/{code}: partner sum differs from World")
        shares = sorted(((k, value / total * 100) for k, value in partners.items()),
                        key=lambda x: (-x[1], x[0]))
        if reporter == 894 and code == "841370":
            note += " В 2025 году заявленная масса выросла почти в 10 раз при снижении стоимости. Проверьте единицы до оценки цены."
        if 899 in partners:
            note += " В числе партнёров есть отдельная строка неуточнённых территорий."
        markets.append(dict(
            hs=code, name=name, sector=sector, series=series,
            partners=[dict(name=NAMES[k], share=round(share, 2)) for k, share in shares[:3]],
            supplierCount=len(partners), hhi=round(math.fsum(s*s for _, s in shares)),
            note=note, check=check, url=url(reporter, LAST, [code]),
            partnerUrl=url(reporter, LAST, [code], True), seriesUrl=url(reporter, LAST - 1, [code]),
        ))
    return markets


def render(fetch=download):
    zambia = build(894, 2022, tuple(MARKETS), fetch)
    demos = {"COD": build(180, 2024, DEMO, fetch), "TZA": build(834, 2024, DEMO, fetch)}
    def encode(value):
        return json.dumps(value, ensure_ascii=False, indent=2, allow_nan=False) + "\n"
    return {
        "zmbMarkets.ts": HEADER + TYPE + "\n\nexport const zmbMarkets: CivilMarket[] = " + encode(zambia),
        "demoMarkets.ts": HEADER + "import type { CivilMarket } from './zmbMarkets'\n\n"
                          + "export const demoMarkets: Record<string, CivilMarket[]> = " + encode(demos),
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--write", action="store_true", help="update both country tables")
    options = parser.parse_args()
    for filename, data in render().items():
        target = CONTENT / filename
        if options.write:
            target.write_text(data, encoding="utf-8")
        elif target.read_text(encoding="utf-8") != data:
            raise SystemExit(f"{filename} differs. Review API revisions with --write and git diff.")
        print(filename, "OK")

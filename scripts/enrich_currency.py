#!/usr/bin/env python3
"""
Enrich currency / FX block for all 55 African countries.

Sources (no invented figures / politics):
  - World Bank WDI PA.NUS.FCRF (official LCU per USD, IMF IFS via WDI)
  - Cross-rate LCU/EUR via DEU PA.NUS.FCRF (EUR per USD)
  - Context: FP.CPI.TOTL.ZG, FI.RES.TOTL.CD
  - Narrative factors: curated, sourced regime/commodity/controls + auto from series
  - ESH / SOM: explicit series gap

Usage:
  python3 scripts/enrich_currency.py --fetch
  python3 scripts/enrich_currency.py --apply
  python3 scripts/enrich_currency.py --fetch --apply
"""
from __future__ import annotations

import argparse
import json
import time
import urllib.request
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
COUNTRIES_PATH = ROOT / "src/data/countries.json"
PUBLIC_PATH = ROOT / "public/data/countries.json"
WB_CACHE = ROOT / "scripts/wb_fx_cache.json"

UA = {
    "User-Agent": "afrika-map-fx/1.0 (+https://arm.gorelikov.ae)",
    "Accept": "application/json",
}
WB_SKIP = {"ESH"}
FX_URL = "https://data.worldbank.org/indicator/PA.NUS.FCRF"
CPI_URL = "https://data.worldbank.org/indicator/FP.CPI.TOTL.ZG"
RES_URL = "https://data.worldbank.org/indicator/FI.RES.TOTL.CD"

# Currency metadata (ISO 4217 / common names). CFA zones share codes.
CURRENCY: dict[str, tuple[str, str]] = {
    "AGO": ("AOA", "Кванза"),
    "BDI": ("BIF", "Бурундийский франк"),
    "BEN": ("XOF", "Франк КФА (BCEAO)"),
    "BFA": ("XOF", "Франк КФА (BCEAO)"),
    "BWA": ("BWP", "Пула"),
    "CAF": ("XAF", "Франк КФА (BEAC)"),
    "CIV": ("XOF", "Франк КФА (BCEAO)"),
    "CMR": ("XAF", "Франк КФА (BEAC)"),
    "COD": ("CDF", "Конголезский франк"),
    "COG": ("XAF", "Франк КФА (BEAC)"),
    "COM": ("KMF", "Коморский франк"),
    "CPV": ("CVE", "Эскудо Кабо-Верде"),
    "DJI": ("DJF", "Франк Джибути"),
    "DZA": ("DZD", "Алжирский динар"),
    "EGY": ("EGP", "Египетский фунт"),
    "ERI": ("ERN", "Накфа"),
    "ESH": ("MAD", "Дирхам (де-факто / спорный статус)"),
    "ETH": ("ETB", "Быр"),
    "GAB": ("XAF", "Франк КФА (BEAC)"),
    "GHA": ("GHS", "Седи"),
    "GIN": ("GNF", "Гвинейский франк"),
    "GMB": ("GMD", "Даласи"),
    "GNB": ("XOF", "Франк КФА (BCEAO)"),
    "GNQ": ("XAF", "Франк КФА (BEAC)"),
    "KEN": ("KES", "Кенийский шиллинг"),
    "LBR": ("LRD", "Либерийский доллар"),
    "LBY": ("LYD", "Ливийский динар"),
    "LSO": ("LSL", "Лоти (привязка к ZAR)"),
    "MAR": ("MAD", "Марокканский дирхам"),
    "MDG": ("MGA", "Ариари"),
    "MLI": ("XOF", "Франк КФА (BCEAO)"),
    "MOZ": ("MZN", "Метикал"),
    "MRT": ("MRU", "Угия"),
    "MUS": ("MUR", "Маврикийская рупия"),
    "MWI": ("MWK", "Квача Малави"),
    "NAM": ("NAD", "Доллар Намибии (привязка к ZAR)"),
    "NER": ("XOF", "Франк КФА (BCEAO)"),
    "NGA": ("NGN", "Найра"),
    "RWA": ("RWF", "Франк Руанды"),
    "SDN": ("SDG", "Суданский фунт"),
    "SEN": ("XOF", "Франк КФА (BCEAO)"),
    "SLE": ("SLE", "Леоне"),
    "SOM": ("SOS", "Сомалийский шиллинг"),
    "SSD": ("SSP", "Южносуданский фунт"),
    "STP": ("STN", "Добра"),
    "SWZ": ("SZL", "Лилангени (привязка к ZAR)"),
    "SYC": ("SCR", "Сейшельская рупия"),
    "TCD": ("XAF", "Франк КФА (BEAC)"),
    "TGO": ("XOF", "Франк КФА (BCEAO)"),
    "TUN": ("TND", "Тунисский динар"),
    "TZA": ("TZS", "Танзанийский шиллинг"),
    "UGA": ("UGX", "Угандийский шиллинг"),
    "ZAF": ("ZAR", "Рэнд"),
    "ZMB": ("ZMW", "Квача Замбии"),
    "ZWE": ("ZWG", "ZiG / наследие мультивалютного режима"),
}

# Institutional central banks — public entities, not invented persons.
CENTRAL_BANKS: dict[str, tuple[str, str, str | None]] = {
    "AGO": ("BNA (Banco Nacional de Angola)", "Центральный банк", "https://www.bna.ao/"),
    "BDI": ("BRB (Banque de la République du Burundi)", "Центральный банк", "https://www.brb.bi/"),
    "BEN": ("BCEAO", "Центральный банк зоны франка КФА (UEMOA)", "https://www.bceao.int/"),
    "BFA": ("BCEAO", "Центральный банк зоны франка КФА (UEMOA)", "https://www.bceao.int/"),
    "BWA": ("Bank of Botswana", "Центральный банк", "https://www.bankofbotswana.bw/"),
    "CAF": ("BEAC", "Центральный банк зоны франка КФА (CEMAC)", "https://www.beac.int/"),
    "CIV": ("BCEAO", "Центральный банк зоны франка КФА (UEMOA)", "https://www.bceao.int/"),
    "CMR": ("BEAC", "Центральный банк зоны франка КФА (CEMAC)", "https://www.beac.int/"),
    "COD": ("BCC (Banque Centrale du Congo)", "Центральный банк", "https://www.bcc.cd/"),
    "COG": ("BEAC", "Центральный банк зоны франка КФА (CEMAC)", "https://www.beac.int/"),
    "COM": ("BCC (Banque Centrale des Comores)", "Центральный банк", "https://www.banque-comores.km/"),
    "CPV": ("BCV (Banco de Cabo Verde)", "Центральный банк", "https://www.bcv.cv/"),
    "DJI": ("BCD (Banque Centrale de Djibouti)", "Центральный банк", "https://banque-centrale.dj/"),
    "DZA": ("Banque d'Algérie", "Центральный банк", "https://www.bank-of-algeria.dz/"),
    "EGY": ("CBE (Central Bank of Egypt)", "Центральный банк", "https://www.cbe.org.eg/"),
    "ERI": ("Bank of Eritrea", "Центральный банк", None),
    "ESH": ("—", "нет отдельного ЦБ / спорный статус территории", None),
    "ETH": ("NBE (National Bank of Ethiopia)", "Центральный банк", "https://nbe.gov.et/"),
    "GAB": ("BEAC", "Центральный банк зоны франка КФА (CEMAC)", "https://www.beac.int/"),
    "GHA": ("Bank of Ghana", "Центральный банк", "https://www.bog.gov.gh/"),
    "GIN": ("BCRG (Banque Centrale de la République de Guinée)", "Центральный банк", "https://www.bcrg-guinee.org/"),
    "GMB": ("Central Bank of The Gambia", "Центральный банк", "https://www.cbg.gm/"),
    "GNB": ("BCEAO", "Центральный банк зоны франка КФА (UEMOA)", "https://www.bceao.int/"),
    "GNQ": ("BEAC", "Центральный банк зоны франка КФА (CEMAC)", "https://www.beac.int/"),
    "KEN": ("Central Bank of Kenya", "Центральный банк", "https://www.centralbank.go.ke/"),
    "LBR": ("Central Bank of Liberia", "Центральный банк", "https://www.cbl.org.lr/"),
    "LBY": ("CBL (Central Bank of Libya)", "Центральный банк", "https://cbl.gov.ly/"),
    "LSO": ("Central Bank of Lesotho", "Центральный банк", "https://www.centralbank.org.ls/"),
    "MAR": ("Bank Al-Maghrib", "Центральный банк", "https://www.bkam.ma/"),
    "MDG": ("Banky Foiben'i Madagasikara", "Центральный банк", "https://www.banky-foibe.mg/"),
    "MLI": ("BCEAO", "Центральный банк зоны франка КФА (UEMOA)", "https://www.bceao.int/"),
    "MOZ": ("Banco de Moçambique", "Центральный банк", "https://www.bancomoc.mz/"),
    "MRT": ("BCM (Banque Centrale de Mauritanie)", "Центральный банк", "https://www.bcm.mr/"),
    "MUS": ("Bank of Mauritius", "Центральный банк", "https://www.bom.mu/"),
    "MWI": ("Reserve Bank of Malawi", "Центральный банк", "https://www.rbm.mw/"),
    "NAM": ("Bank of Namibia", "Центральный банк", "https://www.bon.com.na/"),
    "NER": ("BCEAO", "Центральный банк зоны франка КФА (UEMOA)", "https://www.bceao.int/"),
    "NGA": ("CBN (Central Bank of Nigeria)", "Центральный банк", "https://www.cbn.gov.ng/"),
    "RWA": ("National Bank of Rwanda", "Центральный банк", "https://www.bnr.rw/"),
    "SDN": ("Central Bank of Sudan", "Центральный банк", "https://cbos.gov.sd/"),
    "SEN": ("BCEAO", "Центральный банк зоны франка КФА (UEMOA)", "https://www.bceao.int/"),
    "SLE": ("Bank of Sierra Leone", "Центральный банк", "https://www.bsl.gov.sl/"),
    "SOM": ("Central Bank of Somalia", "Центральный банк", "https://centralbank.gov.so/"),
    "SSD": ("Bank of South Sudan", "Центральный банк", "https://bankofsouthsudan.org/"),
    "STP": ("BCSTP (Banco Central de São Tomé e Príncipe)", "Центральный банк", None),
    "SWZ": ("Central Bank of Eswatini", "Центральный банк", "https://www.centralbank.org.sz/"),
    "SYC": ("Central Bank of Seychelles", "Центральный банк", "https://www.cbs.sc/"),
    "TCD": ("BEAC", "Центральный банк зоны франка КФА (CEMAC)", "https://www.beac.int/"),
    "TGO": ("BCEAO", "Центральный банк зоны франка КФА (UEMOA)", "https://www.bceao.int/"),
    "TUN": ("BCT (Banque Centrale de Tunisie)", "Центральный банк", "https://www.bct.gov.tn/"),
    "TZA": ("Bank of Tanzania", "Центральный банк", "https://www.bot.go.tz/"),
    "UGA": ("Bank of Uganda", "Центральный банк", "https://www.bou.or.ug/"),
    "ZAF": ("SARB (South African Reserve Bank)", "Центральный банк", "https://www.resbank.co.za/"),
    "ZMB": ("Банк Замбии (Bank of Zambia)", "Центральный банк", "https://www.boz.zm/"),
    "ZWE": ("RBZ (Reserve Bank of Zimbabwe)", "Центральный банк", "https://www.rbz.co.zw/"),
}

# Curated narrative factors (honest, sourced). Only documented events.
# kind: commodity | inflation | reserves | capital_controls | regime
CURATED: dict[str, list[dict[str, str]]] = {
    "COD": [
        {
            "kind": "commodity",
            "years": "2020–2025",
            "text": "Курс CDF чувствителен к валютной выручке от меди/кобальта и логистике экспорта (медный пояс); шоки цен на металлы и экспортные режимы меняют предложение валюты.",
            "sourceUrl": "https://data.worldbank.org/indicator/PA.NUS.FCRF",
        },
        {
            "kind": "regime",
            "years": "2019; 2023",
            "text": "Переход власти к Феликсу Чисекеди (2019) и переизбрание (дек. 2023) — публично задокументированные электоральные смены; прямой вклад в курс не квантифицирован открытыми рядами.",
            "sourceUrl": "https://www.cia.gov/the-world-factbook/countries/congo-democratic-republic-of-the/",
        },
    ],
    "NGA": [
        {
            "kind": "capital_controls",
            "years": "2023–2024",
            "text": "После инаугурации Тинубу CBN отказалась от множественных курсов и смягчила доступ к валюте; найра резко ослабла к USD в официальном ряду WDI.",
            "sourceUrl": "https://www.cbn.gov.ng/",
        },
        {
            "kind": "commodity",
            "years": "2020–2025",
            "text": "Нефтезависимость: падение добычи/кражи в дельте Нигера и цены на нефть бьют по предложению долларов.",
            "sourceUrl": "https://www.eia.gov/international/analysis/country/NGA",
        },
        {
            "kind": "regime",
            "years": "2023",
            "text": "Президентские выборы 2023 и смена экономической команды — фон для FX-реформы; сам факт выборов — открытый источник.",
            "sourceUrl": "https://www.cia.gov/the-world-factbook/countries/nigeria/",
        },
    ],
    "EGY": [
        {
            "kind": "capital_controls",
            "years": "2022–2024",
            "text": "Серия девальваций/переходов к более гибкому курсу под давлением резервов и программы с МВФ; официальный EGP/USD вырос примерно втрое (2019→2025, WDI).",
            "sourceUrl": "https://www.imf.org/en/Countries/EGY",
        },
        {
            "kind": "commodity",
            "years": "2022–2025",
            "text": "Импорт топлива/СПГ и спад собственной газодобычи усиливают спрос на валюту; туризм и Суэц — ключевые источники долларов.",
            "sourceUrl": "https://www.eia.gov/international/analysis/country/EGY",
        },
    ],
    "ETH": [
        {
            "kind": "capital_controls",
            "years": "2024",
            "text": "Июль 2024: объявлен переход к рыночному курсу быра (конец жёсткой фиксации) в рамках реформ/поддержки партнёров — резкое ослабление в официальном ряду.",
            "sourceUrl": "https://nbe.gov.et/",
        },
        {
            "kind": "regime",
            "years": "2020–2022",
            "text": "Конфликт в Тиграе и гуманитарный/фискальный шок — публично задокументированы; давление на резервы и параллельный рынок валюты широко отмечалось открытыми источниками.",
            "sourceUrl": "https://www.cia.gov/the-world-factbook/countries/ethiopia/",
        },
    ],
    "GHA": [
        {
            "kind": "inflation",
            "years": "2022–2023",
            "text": "Долговой стресс и всплеск CPI сопровождались резким ослаблением седи; программа МВФ и стабилизация — открытый макрофон.",
            "sourceUrl": "https://www.imf.org/en/Countries/GHA",
        },
        {
            "kind": "regime",
            "years": "2024",
            "text": "Всеобщие выборы 2024 (возвращение Дж. Махамы) — задокументированная смена власти; влияние на курс опосредованное через ожидания политики.",
            "sourceUrl": "https://www.cia.gov/the-world-factbook/countries/ghana/",
        },
    ],
    "AGO": [
        {
            "kind": "commodity",
            "years": "2020–2025",
            "text": "Кванза следует за нефтяной выручкой и фискальным циклом OPEC-exit профиля; ослабление к USD в WDI ~+150% за 2019–2025.",
            "sourceUrl": "https://www.eia.gov/international/analysis/country/AGO",
        },
    ],
    "ZAF": [
        {
            "kind": "commodity",
            "years": "2020–2025",
            "text": "Рэнд — свободно плавающий; чувствителен к ценам на сырьё, риск-аппетиту EM и внутренним факторам (энергокризис Eskom).",
            "sourceUrl": "https://www.resbank.co.za/",
        },
        {
            "kind": "regime",
            "years": "2024",
            "text": "Выборы 2024 и формирование Government of National Unity — публичный факт; курс реагирует на политический риск, без однозначной каузации в годовом ряде.",
            "sourceUrl": "https://www.cia.gov/the-world-factbook/countries/south-africa/",
        },
    ],
    "KEN": [
        {
            "kind": "regime",
            "years": "2022",
            "text": "Выборы 2022 (Уильям Руто) — открытый электоральный переход; давление на KES усиливалось долговым и импортным фоном 2022–2024.",
            "sourceUrl": "https://www.cia.gov/the-world-factbook/countries/kenya/",
        },
    ],
    "SDN": [
        {
            "kind": "regime",
            "years": "2019; 2021; 2023–",
            "text": "Свержение Башира (2019), военный переворот 2021 и война SAF–RSF с 2023 — публично задокументированные потрясения; ряд SDG в WDI обрывается/искажён конфликтом.",
            "sourceUrl": "https://www.cia.gov/the-world-factbook/countries/sudan/",
        },
        {
            "kind": "inflation",
            "years": "2019–2022",
            "text": "Гиперинфляционный эпизод и многократное ослабление фунта в официальном ряде до обрыва данных.",
            "sourceUrl": "https://data.worldbank.org/indicator/PA.NUS.FCRF",
        },
    ],
    "SSD": [
        {
            "kind": "commodity",
            "years": "2019–2024",
            "text": "Нефтезависимость и перебои экспорта через Судан критичны для предложения валюты; SSP/USD в WDI ослаб на порядок.",
            "sourceUrl": "https://www.eia.gov/international/analysis/country/SSD",
        },
        {
            "kind": "regime",
            "years": "2018–2025",
            "text": "Хрупкое соглашение о мире / единстве и отсрочки выборов — открытый политический фон; безопасность и нефть связаны с курсом.",
            "sourceUrl": "https://www.cia.gov/the-world-factbook/countries/south-sudan/",
        },
    ],
    "MLI": [
        {
            "kind": "regime",
            "years": "2020; 2021",
            "text": "Военные перевороты 2020 и 2021 — задокументированы; валюта XOF общая для UEMOA (курс к EUR фиксирован), шок проявляется через риск/резервы зоны, не через отдельный «мали-курс».",
            "sourceUrl": "https://www.cia.gov/the-world-factbook/countries/mali/",
        },
    ],
    "BFA": [
        {
            "kind": "regime",
            "years": "2022",
            "text": "Два военных переворота в 2022 — публичные факты; XOF привязан к EUR через BCEAO, поэтому LCU/USD движется с EURUSD, а не как независимая национальная валюта.",
            "sourceUrl": "https://www.cia.gov/the-world-factbook/countries/burkina-faso/",
        },
    ],
    "NER": [
        {
            "kind": "regime",
            "years": "2023",
            "text": "Переворот июля 2023 и санкции ECOWAS — открытый фон; валюта — XOF (BCEAO).",
            "sourceUrl": "https://www.cia.gov/the-world-factbook/countries/niger/",
        },
    ],
    "GIN": [
        {
            "kind": "regime",
            "years": "2021",
            "text": "Переворот сент. 2021 — задокументирован; GNF — отдельная валюта, чувствительная к экспорту бокситов/инфляции.",
            "sourceUrl": "https://www.cia.gov/the-world-factbook/countries/guinea/",
        },
        {
            "kind": "commodity",
            "years": "2019–2025",
            "text": "Бокситы/глинозём — основной источник валюты; ценовые и логистические шоки бьют по предложению FX.",
            "sourceUrl": "https://data.worldbank.org/",
        },
    ],
    "GAB": [
        {
            "kind": "regime",
            "years": "2023",
            "text": "Военный переворот авг. 2023 — публичный факт; валюта XAF (BEAC), курс к EUR фиксирован.",
            "sourceUrl": "https://www.cia.gov/the-world-factbook/countries/gabon/",
        },
        {
            "kind": "commodity",
            "years": "2019–2025",
            "text": "Нефть доминирует в валютной выручке; профиль OPEC/добычи задаёт внешний баланс.",
            "sourceUrl": "https://www.eia.gov/international/analysis/country/GAB",
        },
    ],
    "TCD": [
        {
            "kind": "regime",
            "years": "2021",
            "text": "Гибель Идриса Деби и переходный военный совет (2021) — открытые факты; валюта XAF (BEAC).",
            "sourceUrl": "https://www.cia.gov/the-world-factbook/countries/chad/",
        },
        {
            "kind": "commodity",
            "years": "2019–2025",
            "text": "Нефтяной экспорт — ключевой источник валюты при узкой диверсификации.",
            "sourceUrl": "https://www.eia.gov/international/analysis/country/TCD",
        },
    ],
    "TUN": [
        {
            "kind": "regime",
            "years": "2021–2024",
            "text": "Консолидация власти президентом Саидом (с 2021) и конституционный референдум — публичный фон; давление на TND через резервы/внешний долг.",
            "sourceUrl": "https://www.cia.gov/the-world-factbook/countries/tunisia/",
        },
    ],
    "ZWE": [
        {
            "kind": "capital_controls",
            "years": "2019–2024",
            "text": "Многократные валютные реформы (ZWL → мультивалютность → ZiG в 2024): ряд WDI PA.NUS.FCRF нельзя читать как простую «ревальвацию» — смена единиц/режима.",
            "sourceUrl": "https://www.rbz.co.zw/",
        },
        {
            "kind": "inflation",
            "years": "2019–2024",
            "text": "Эпизоды очень высокой инфляции и долларизации — открытый макрофон; официальный ряд курса требует осторожной интерпретации.",
            "sourceUrl": "https://data.worldbank.org/indicator/FP.CPI.TOTL.ZG",
        },
    ],
    "ZMB": [
        {
            "kind": "commodity",
            "years": "2019–2025",
            "text": "Медь — главный источник валюты. Долговой дефолт, реструктуризация и цена меди давили на квачу.",
            "sourceUrl": "https://www.imf.org/en/Countries/ZMB",
        },
    ],
    "LBY": [
        {
            "kind": "regime",
            "years": "2019–2025",
            "text": "Раскол институтов и конкуренция за контроль над нефтью/ЦБ — публичный фон; скачок LYD/USD в официальном ряде отражает режимный и нефтегазовый шок.",
            "sourceUrl": "https://www.cia.gov/the-world-factbook/countries/libya/",
        },
        {
            "kind": "commodity",
            "years": "2019–2025",
            "text": "Нефть — почти единственный крупный источник валюты; перебои добычи/экспорта бьют по курсу и резервам.",
            "sourceUrl": "https://www.eia.gov/international/analysis/country/LBY",
        },
    ],
    "SEN": [
        {
            "kind": "regime",
            "years": "2024",
            "text": "Выборы 2024 (Бассиру Диомай Фай) — задокументированная смена власти; валюта XOF (BCEAO), LCU/USD ≈ движение EURUSD.",
            "sourceUrl": "https://www.cia.gov/the-world-factbook/countries/senegal/",
        },
    ],
    "MOZ": [
        {
            "kind": "commodity",
            "years": "2022–2025",
            "text": "СПГ/газ Cabo Delgado и уголь/алюминий — растущие источники валюты; безопасность на севере влияет на инвестпоток.",
            "sourceUrl": "https://www.eia.gov/international/analysis/country/MOZ",
        },
        {
            "kind": "regime",
            "years": "2024",
            "text": "Выборы 2024 и последующие протесты — открытый политический фон (влияние на курс опосредованное).",
            "sourceUrl": "https://www.cia.gov/the-world-factbook/countries/mozambique/",
        },
    ],
    "DZA": [
        {
            "kind": "commodity",
            "years": "2019–2025",
            "text": "Нефть и газ определяют предложение валюты и фискальный баланс; DZD управляемо регулируется относительно внешних шоков.",
            "sourceUrl": "https://www.eia.gov/international/analysis/country/DZA",
        },
    ],
    "MAR": [
        {
            "kind": "regime",
            "years": "—",
            "text": "Режим обменного курса — управляемое плавание дирхама (Bank Al-Maghrib); без резкой «политической» девальвации в окне 2019–2025 по WDI.",
            "sourceUrl": "https://www.bkam.ma/",
        },
    ],
    "CIV": [
        {
            "kind": "commodity",
            "years": "2019–2025",
            "text": "Какао — ключевой валютный экспорт при XOF (фикс к EUR); шоки цен на какао важнее «суверенного» курса к USD.",
            "sourceUrl": "https://data.worldbank.org/",
        },
    ],
    "COG": [
        {
            "kind": "commodity",
            "years": "2019–2025",
            "text": "Нефть доминирует в валютной выручке; XAF привязан к EUR (BEAC).",
            "sourceUrl": "https://www.eia.gov/international/analysis/country/COG",
        },
    ],
    "CMR": [
        {
            "kind": "commodity",
            "years": "2019–2025",
            "text": "Нефть и агроэкспорт при валюте XAF (BEAC); LCU/USD движется с евро.",
            "sourceUrl": "https://www.eia.gov/international/analysis/country/CMR",
        },
    ],
    "RWA": [
        {
            "kind": "inflation",
            "years": "2022–2024",
            "text": "Давление на RWF через импорт продовольствия/топлива и внешний баланс; ослабление к USD в официальном ряде ~+60% (2019–2025).",
            "sourceUrl": "https://data.worldbank.org/indicator/PA.NUS.FCRF",
        },
    ],
    "UGA": [
        {
            "kind": "commodity",
            "years": "2019–2025",
            "text": "Кофе/агро и ожидания нефти Albertine — фон для UGX; курс относительно устойчив к USD в окне WDI.",
            "sourceUrl": "https://data.worldbank.org/indicator/PA.NUS.FCRF",
        },
    ],
    "TZA": [
        {
            "kind": "commodity",
            "years": "2019–2025",
            "text": "Золото, туризм, агро — источники валюты; TZS ослабевал умеренно относительно экстремумов региона.",
            "sourceUrl": "https://data.worldbank.org/indicator/PA.NUS.FCRF",
        },
    ],
    "BWA": [
        {
            "kind": "commodity",
            "years": "2019–2025",
            "text": "Алмазы (Debswana) — основа валютной выручки; пула управляется относительно корзины с учётом ZAR.",
            "sourceUrl": "https://www.bankofbotswana.bw/",
        },
    ],
    "NAM": [
        {
            "kind": "regime",
            "years": "—",
            "text": "NAD в Common Monetary Area с ZAR (1:1) — институциональная привязка, не отдельный плавающий режим.",
            "sourceUrl": "https://www.bon.com.na/",
        },
    ],
    "LSO": [
        {
            "kind": "regime",
            "years": "—",
            "text": "Лоти привязан к рэнду (CMA); динамика к USD = динамика ZAR.",
            "sourceUrl": "https://www.centralbank.org.ls/",
        },
    ],
    "SWZ": [
        {
            "kind": "regime",
            "years": "—",
            "text": "Лилангени привязан к рэнду (CMA); отдельного плавания к USD нет.",
            "sourceUrl": "https://www.centralbank.org.sz/",
        },
    ],
    "SLE": [
        {
            "kind": "inflation",
            "years": "2021–2023",
            "text": "Сильное ослабление леоне в официальном ряде; реденоминация 2022 (SLE) требует осторожности при сравнении уровней.",
            "sourceUrl": "https://www.bsl.gov.sl/",
        },
    ],
    "MWI": [
        {
            "kind": "capital_controls",
            "years": "2023–2024",
            "text": "Девальвации/корректировки квачи при дефиците валюты и зависимости от табака/помощи — открытый макрофон.",
            "sourceUrl": "https://www.rbm.mw/",
        },
    ],
    "ERI": [
        {
            "kind": "capital_controls",
            "years": "2019–2025",
            "text": "Официальный ряд ERN/USD в WDI почти плоский (фиксация); параллельный рынок и валютный контроль широко отмечаются открытыми обзорами — уровни параллели в этот датасет не включены.",
            "sourceUrl": "https://data.worldbank.org/indicator/PA.NUS.FCRF",
        },
    ],
    "SOM": [
        {
            "kind": "regime",
            "years": "2019–2025",
            "text": "Нет ряда PA.NUS.FCRF в WDI для SOM в окне 2019–2025; долларизация и фрагментация денежного обращения — качественный фон без числового графика.",
            "sourceUrl": "https://data.worldbank.org/indicator/PA.NUS.FCRF",
        },
    ],
    "ESH": [
        {
            "kind": "regime",
            "years": "—",
            "text": "Нет ISO-ряда WDI по валюте Западной Сахары; на контролируемых Марокко территориях обращается MAD. Отдельного суверенного FX-ряда нет.",
            "sourceUrl": "https://data.worldbank.org/",
        },
    ],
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


def fetch_wb(isos: list[str]) -> dict:
    cache: dict[str, Any] = {"fetchedAt": time.strftime("%Y-%m-%d"), "indicators": {}}
    query = [i for i in isos if i not in WB_SKIP]
    for code in ["PA.NUS.FCRF", "FP.CPI.TOTL.ZG", "FI.RES.TOTL.CD"]:
        print(f"WDI {code}…")
        countries = query + (["DEU"] if code == "PA.NUS.FCRF" else [])
        by_iso: dict[str, dict[str, float]] = {i: {} for i in countries}
        chunks = [countries[i : i + 18] for i in range(0, len(countries), 18)]
        for chunk in chunks:
            url = (
                f"https://api.worldbank.org/v2/country/{';'.join(chunk)}/indicator/{code}"
                f"?format=json&date=2019:2025&per_page=20000"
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


def latest(by_year: dict[str, float] | None) -> tuple[float | None, str | None]:
    if not by_year:
        return None, None
    y = max(by_year.keys(), key=lambda x: int(x))
    return by_year[y], y


def fmt_rate(v: float) -> str:
    if v >= 1000:
        return f"{v:,.1f}".replace(",", " ")
    if v >= 100:
        return f"{v:.2f}"
    if v >= 10:
        return f"{v:.3f}"
    return f"{v:.4f}"


def fmt_usd(v: float) -> str:
    if abs(v) >= 1e9:
        return f"${v / 1e9:.2f} млрд"
    if abs(v) >= 1e6:
        return f"${v / 1e6:.1f} млн"
    return f"${v:,.0f}"


def build_series(
    by_year: dict[str, float],
    *,
    sid: str,
    label: str,
    unit: str,
    url: str,
    note: str | None = None,
) -> dict | None:
    items = sorted(((int(y), v) for y, v in by_year.items()), key=lambda x: x[0])
    if len(items) < 2:
        return None
    # ~5y window: keep last 7 annual points (2019–2025)
    items = items[-7:]
    return {
        "id": sid,
        "label": label,
        "unit": unit,
        "points": [{"year": y, "value": round(v, 6)} for y, v in items],
        "asOf": str(items[-1][0]),
        "sourceUrl": url,
        **({"note": note} if note else {}),
    }


def cross_eur(
    fx_usd: dict[str, float], eur_usd: dict[str, float]
) -> dict[str, float]:
    out: dict[str, float] = {}
    for y, v in fx_usd.items():
        e = eur_usd.get(y)
        if e and e > 0:
            out[y] = v / e
    return out


def auto_factors(
    iso: str,
    fx: dict[str, float],
    cpi: dict[str, float],
    reserves: dict[str, float],
) -> list[dict[str, str]]:
    """Quantitative companions from open series (not political claims)."""
    out: list[dict[str, str]] = []
    ys = sorted(fx.keys(), key=int)
    if iso != "ZMB" and len(ys) >= 2:
        a, b = fx[ys[0]], fx[ys[-1]]
        if a > 0:
            chg = (b / a - 1) * 100
            if chg > 5:
                direction = "ослабление LCU к USD"
            elif chg < -5:
                direction = "укрепление LCU к USD"
            else:
                direction = "относительно стабильный LCU/USD"
            out.append(
                {
                    "kind": "inflation",
                    "years": f"{ys[0]}–{ys[-1]}",
                    "text": (
                        f"Динамика официального курса (WDI PA.NUS.FCRF): "
                        f"{fmt_rate(a)} → {fmt_rate(b)} LCU за 1 USD "
                        f"({direction}, {chg:+.0f}%)."
                    ),
                    "sourceUrl": FX_URL,
                }
            )

    cys = sorted(cpi.keys(), key=int)
    if cys:
        peak_y = max(cys, key=lambda y: cpi[y])
        peak_v = cpi[peak_y]
        last_v, last_y = cpi[cys[-1]], cys[-1]
        if peak_v >= 15 or last_v >= 10:
            out.append(
                {
                    "kind": "inflation",
                    "years": f"{cys[0]}–{cys[-1]}",
                    "text": (
                        (
                            "Инфляция потребительских цен: пик "
                            f"{peak_v:.1f}".replace(".", ",")
                            + f"% в {peak_y} году, в {last_y} году — "
                            + f"{last_v:.1f}".replace(".", ",")
                            + "%."
                        )
                        if iso == "ZMB"
                        else (
                            f"Инфляция CPI (WDI): пик {peak_v:.1f}% в {peak_y}; "
                            f"последнее {last_v:.1f}% ({last_y}). "
                            f"Высокая инфляция обычно сопровождается ослаблением LCU."
                        )
                    ),
                    "sourceUrl": CPI_URL,
                }
            )

    rys = sorted(reserves.keys(), key=int)
    if len(rys) >= 2:
        ra, rb = reserves[rys[0]], reserves[rys[-1]]
        if ra > 0:
            rchg = (rb / ra - 1) * 100
            out.append(
                {
                    "kind": "reserves",
                    "years": f"{rys[0]}–{rys[-1]}",
                    "text": (
                        f"Валютные резервы (вкл. золото, WDI FI.RES.TOTL.CD): "
                        f"{fmt_usd(ra)} → {fmt_usd(rb)} ({rchg:+.0f}%)."
                    ),
                    "sourceUrl": RES_URL,
                }
            )
    elif len(rys) == 1:
        out.append(
            {
                "kind": "reserves",
                "years": rys[0],
                "text": f"Валютные резервы (WDI): {fmt_usd(reserves[rys[0]])} ({rys[0]}).",
                "sourceUrl": RES_URL,
            }
        )
    return out


def merge_factors(iso: str, auto: list[dict[str, str]]) -> list[dict[str, str]]:
    """Curated first; add auto CPI/reserves/swing without inventing politics."""
    out = list(CURATED.get(iso, []))
    have_reserves = any(f["kind"] == "reserves" for f in out)
    have_cpi_text = any("Инфляция CPI" in f.get("text", "") for f in out)
    have_swing = any("Динамика официального курса" in f.get("text", "") for f in out)

    for f in auto:
        text = f.get("text", "")
        if "Динамика официального курса" in text:
            if have_swing:
                continue
            out.append(f)
            have_swing = True
            continue
        if "Инфляция CPI" in text:
            if have_cpi_text:
                continue
            out.append(f)
            have_cpi_text = True
            continue
        if f["kind"] == "reserves":
            if have_reserves:
                continue
            out.append(f)
            have_reserves = True
    return out


def dm_bank(iso: str) -> list[dict[str, Any]]:
    row = CENTRAL_BANKS.get(iso)
    if not row:
        return [
            {
                "name": "—",
                "role": "нет открытых данных",
                "confidence": "none",
                "note": "Центральный банк не указан в срезе",
            }
        ]
    name, role, url = row
    if name == "—":
        return [
            {
                "name": "—",
                "role": role,
                "confidence": "none",
                "note": "Нет отдельного эмитента валюты в открытом ISO-контуре",
            }
        ]
    d: dict[str, Any] = {
        "name": name,
        "role": role,
        "confidence": "high",
        "asOf": "2025",
        "note": "Институция (не персоналия); мандат денежно-кредитной / курсовой политики",
    }
    if url:
        d["sourceUrl"] = url
    return [d]


def build_profile(c: dict, cache: dict) -> dict:
    iso = c["iso3"]
    code, cname = CURRENCY.get(iso, ("—", "валюта не указана"))
    fx_all = cache["indicators"]["PA.NUS.FCRF"]
    cpi_all = cache["indicators"]["FP.CPI.TOTL.ZG"]
    res_all = cache["indicators"]["FI.RES.TOTL.CD"]
    eur_usd = fx_all.get("DEU") or {}

    sources = [
        "World Bank WDI PA.NUS.FCRF (IMF IFS)",
        "World Bank WDI FP.CPI.TOTL.ZG",
        "World Bank WDI FI.RES.TOTL.CD",
    ]

    if iso == "ESH":
        factors = merge_factors(iso, [])
        return {
            "summary": (
                "Отдельного ряда официального курса для Западной Сахары в WDI нет. "
                "На территориях под администрацией Марокко обращается марокканский дирхам (MAD)."
            ),
            "currencyCode": code,
            "currencyName": cname,
            "series": [],
            "seriesGap": "Нет ISO-ряда PA.NUS.FCRF / отдельного ЦБ в WDI для ESH.",
            "factors": factors,
            "decisionMakers": dm_bank(iso),
            "facts": [
                {
                    "label": "Ряд FX",
                    "value": "нет данных в WDI",
                    "asOf": cache.get("fetchedAt", "2025"),
                    "year": cache.get("fetchedAt", "2025"),
                    "note": "Спорный статус территории; не выдумываем курс",
                    "sourceUrl": FX_URL,
                }
            ],
            "confidence": "none",
            "sources": sources + ["CIA World Factbook / open status notes"],
            "note": "Честный gap: без суверенного FX-ряда",
            "asOf": cache.get("fetchedAt", "2025"),
            "sourceUrl": FX_URL,
        }

    fx = fx_all.get(iso) or {}
    cpi = cpi_all.get(iso) or {}
    reserves = res_all.get(iso) or {}

    if iso == "SOM" or len(fx) < 2:
        factors = merge_factors(iso, auto_factors(iso, fx, cpi, reserves))
        return {
            "summary": (
                f"Для {c.get('nameRu', iso)} нет достаточного официального ряда LCU/USD "
                f"в WDI PA.NUS.FCRF (2019–2025). Валюта: {cname} ({code})."
            ),
            "currencyCode": code,
            "currencyName": cname,
            "series": [],
            "seriesGap": "Нет ряда PA.NUS.FCRF (≥2 точек) в окне 2019–2025.",
            "factors": factors,
            "decisionMakers": dm_bank(iso),
            "facts": [
                {
                    "label": "Ряд FX (USD)",
                    "value": "нет данных / недостаточно точек",
                    "asOf": cache.get("fetchedAt", "2025"),
                    "year": cache.get("fetchedAt", "2025"),
                    "sourceUrl": FX_URL,
                }
            ],
            "confidence": "low",
            "sources": sources,
            "note": "График не строится без ряда; факторы — качественные/частичные",
            "asOf": cache.get("fetchedAt", "2025"),
            "sourceUrl": FX_URL,
        }

    series: list[dict] = []
    s_usd = build_series(
        fx,
        sid="fxUsd",
        label=f"Курс к USD ({code})",
        unit=f"{code}/USD",
        url=FX_URL,
        note="Официальный курс, среднее за период (IMF IFS via WDI)",
    )
    if s_usd:
        series.append(s_usd)

    fx_eur = cross_eur(fx, eur_usd)
    s_eur = build_series(
        fx_eur,
        sid="fxEur",
        label=f"Курс к EUR ({code}, кросс через DEU)",
        unit=f"{code}/EUR",
        url=FX_URL,
        note="Кросс-курс: (LCU/USD) / (EUR/USD), EUR/USD ≈ PA.NUS.FCRF Германии",
    )
    if s_eur:
        series.append(s_eur)

    first_y = min(fx.keys(), key=int)
    last_y = max(fx.keys(), key=int)
    v_first, v_last = fx[first_y], fx[last_y]
    chg = (v_last / v_first - 1) * 100 if v_first else 0

    peg_note = ""
    if code in {"XOF", "XAF", "KMF"}:
        peg_note = " Валюта в режиме фиксации к EUR (зона франка) — LCU/USD движется с евро."
    elif code in {"NAD", "LSL", "SZL"}:
        peg_note = " Привязка к ZAR (Common Monetary Area)."

    def ru_num(v: float, decimals: int) -> str:
        return f"{v:.{decimals}f}".replace(".", ",")

    if iso == "COD" and v_first:
        usd_up = (v_last / v_first - 1) * 100
        franc_px = (v_first / v_last - 1) * 100
        summary = (
            f"{cname} ({code}): официальный курс {fmt_rate(v_first).replace('.', ',')} → "
            f"{fmt_rate(v_last).replace('.', ',')} {code} за 1 USD ({first_y}–{last_y}). "
            f"Котировка: доллар дорожает на {ru_num(usd_up, 1)}%; "
            f"долларовая цена франка падает примерно на {ru_num(abs(franc_px), 1)}%."
        )
    elif iso == "ZMB":
        summary = (
            f"Квача ({code}). В {last_y} году официальный курс — {ru_num(v_last, 3)} квачи за доллар. "
            f"С {first_y} года национальная валюта к доллару ослабла на {ru_num(abs(chg), 1)}%."
        )
    elif iso == "ZWE":
        summary = (
            f"{cname} ({code}): официальный ряд WDI PA.NUS.FCRF не соединяется через "
            f"введение ZiG 5 апреля 2024. 2024 — переходный год. "
            f"Сквозное изменение курса 2020–2025 не показывается: единицы несопоставимы."
        )
    else:
        summary = (
            f"{cname} ({code}): официальный курс {fmt_rate(v_first)} → {fmt_rate(v_last)} "
            f"LCU за 1 USD ({first_y}–{last_y}, {chg:+.0f}%, WDI PA.NUS.FCRF).{peg_note}"
        )

    facts: list[dict] = [
        {
            "label": "Валюта",
            "value": f"{cname} ({code})",
            "asOf": last_y,
            "year": last_y,
            "sourceUrl": FX_URL,
        },
        {
            "label": f"LCU за 1 USD ({last_y})",
            "value": fmt_rate(v_last),
            "asOf": last_y,
            "year": last_y,
            "sourceUrl": FX_URL,
        },
        {
            "label": f"Изменение к USD ({first_y}–{last_y})",
            "value": f"{chg:+.1f}%",
            "asOf": last_y,
            "year": last_y,
            "note": "Рост = ослабление национальной валюты к доллару",
            "sourceUrl": FX_URL,
        },
    ]
    lv, ly = latest(cpi)
    if lv is not None and ly:
        facts.append(
            {
                "label": "Инфляция CPI",
                "value": f"{lv:.1f}%",
                "asOf": ly,
                "year": ly,
                "sourceUrl": CPI_URL,
            }
        )
    rv, ry = latest(reserves)
    if rv is not None and ry:
        facts.append(
            {
                "label": "Валютные резервы (вкл. золото)",
                "value": fmt_usd(rv),
                "asOf": ry,
                "year": ry,
                "sourceUrl": RES_URL,
            }
        )

    factors = merge_factors(iso, auto_factors(iso, fx, cpi, reserves))

    if iso == "ZWE":
        factors = [
            f
            for f in factors
            if "укрепление" not in f.get("text", "")
            and "Динамика официального курса" not in f.get("text", "")
        ]
        facts = [f for f in facts if not str(f.get("label", "")).startswith("Изменение к USD")]
        zig_break = {
            "afterYear": 2024,
            "transitionYear": 2024,
            "label": "Введение ZiG 5 апреля 2024: единицы несопоставимы, линия не соединяется",
            "beforeUnit": "LCU/USD до ZiG",
            "afterUnit": "ZiG/USD",
        }
        for s in series:
            s["breaks"] = [zig_break]
            s["note"] = (
                "2024 — переходный год (ZiG с 5 апреля 2024). "
                "Точка 2025 в единицах ZiG и не продолжение ряда 2020–2024."
            )
    elif iso == "COD" and v_first:
        usd_up = (v_last / v_first - 1) * 100
        franc_px = abs((v_first / v_last - 1) * 100)
        direction = (
            f"{fmt_rate(v_first).replace('.', ',')} → {fmt_rate(v_last).replace('.', ',')} "
            f"CDF за 1 USD. Котировка: доллар дорожает на {ru_num(usd_up, 1)}%; "
            f"долларовая цена франка падает примерно на {ru_num(franc_px, 1)}%."
        )
        for f in factors:
            if "Динамика официального курса" in f.get("text", ""):
                f["text"] = f"Динамика официального курса (WDI PA.NUS.FCRF): {direction}"
        for fact_row in facts:
            if str(fact_row.get("label", "")).startswith("Изменение к USD"):
                fact_row["value"] = (
                    f"доллар дорожает на {ru_num(usd_up, 1)}%; "
                    f"долларовая цена франка падает примерно на {ru_num(franc_px, 1)}%"
                )
                fact_row["note"] = (
                    "Котировка — национальная валюта за 1 USD. "
                    "Рост этого курса значит, что дорожает доллар, а долларовая цена франка падает."
                )

    if iso == "ZMB":
        for series_row in series:
            if series_row.get("id") == "fxUsd":
                series_row["note"] = "Международный валютный фонд, среднее за период, через Всемирный банк."
            elif series_row.get("id") == "fxEur":
                series_row["note"] = "Кросс-курс к евро через официальный курс Германии."

    conf = "high" if len(series) >= 1 and len(fx) >= 5 else "medium"
    if iso in {"ZWE", "SLE", "SDN"}:
        conf = "medium"  # redenomination / conflict caveats

    note = None
    if iso == "ZWE":
        note = "Ряд WDI отражает смену валютных режимов/единиц; не интерпретировать как простую ревальвацию."
    elif iso == "SLE":
        note = "Реденоминация леоне (2022, SLE) — сравнивать уровни осторожно."
    elif iso == "SDN":
        note = "Ряд может обрываться из-за конфликта; последние годы проверяйте asOf."
    elif iso == "ERI":
        note = "Официальный ряд почти фиксирован; параллельный рынок в датасет не включён."

    return {
        "summary": summary,
        "currencyCode": code,
        "currencyName": cname,
        "series": series,
        "factors": factors,
        "decisionMakers": dm_bank(iso),
        "facts": facts,
        "confidence": conf,
        "sources": sources,
        **({"note": note} if note else {}),
        "asOf": last_y,
        "sourceUrl": FX_URL,
    }


def apply(cache: dict) -> None:
    countries = json.loads(COUNTRIES_PATH.read_text())
    n_series = 0
    n_gap = 0
    for c in countries:
        profile = build_profile(c, cache)
        c["currency"] = profile
        if profile.get("series"):
            n_series += 1
        else:
            n_gap += 1
    text = json.dumps(countries, ensure_ascii=False, indent=2) + "\n"
    COUNTRIES_PATH.write_text(text)
    PUBLIC_PATH.parent.mkdir(parents=True, exist_ok=True)
    PUBLIC_PATH.write_text(text)
    print(f"applied currency to {len(countries)} countries; series={n_series}, gap={n_gap}")


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--fetch", action="store_true")
    ap.add_argument("--apply", action="store_true")
    args = ap.parse_args()
    if not args.fetch and not args.apply:
        ap.error("specify --fetch and/or --apply")

    countries = json.loads(COUNTRIES_PATH.read_text())
    isos = [c["iso3"] for c in countries]

    cache = None
    if args.fetch:
        cache = fetch_wb(isos)
    elif WB_CACHE.exists():
        cache = json.loads(WB_CACHE.read_text())
    else:
        raise SystemExit("no cache; run with --fetch")

    if args.apply:
        apply(cache)


if __name__ == "__main__":
    main()

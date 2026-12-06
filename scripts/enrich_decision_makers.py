#!/usr/bin/env python3
"""Добавляет ЛПР по доменам (trade / socio / agro / logistics) без выдуманных имён.

Качество > полнота: именованные фигуры только при публичных источниках;
для остальных стран — «нет открытых данных».
ВТС и energy.decisionMakers не перезаписываются.
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "src" / "data" / "countries.json"
PUBLIC = ROOT / "public" / "data" / "countries.json"

GAP = [
    {
        "name": "—",
        "role": "нет открытых данных",
        "confidence": "none",
        "note": "Персоналии/мандаты не курировались в открытых источниках среза",
    }
]

CIA_COD = "https://www.cia.gov/resources/world-leaders/foreign-governments/congo-democratic-republic-of-the"
PRIMATURE = "https://www.primature.gouv.cd/gouvernement/membres-gouvernement-2/"
AGO_GOV = "https://governo.gov.ao/ministro"


def dm(name: str, role: str, *, conf: str = "high", as_of: str = "2025",
       source: str | None = None, note: str | None = None) -> dict:
    out: dict = {
        "name": name,
        "role": role,
        "confidence": conf,
        "asOf": as_of,
    }
    if source:
        out["sourceUrl"] = source
    if note:
        out["note"] = note
    return out


# Курируемые страны: COD + соседи + крупные хабы с проверяемыми публичными ролями.
CURATED: dict[str, dict] = {
    "COD": {
        "trade": [
            dm("Жюльен Палуку Кахонгья", "Министр внешней торговли",
               source=CIA_COD, note="Правительство Suminwa II (авг. 2025)"),
            dm("Даниэль Мукоко Самба", "Вице-премьер, министр нац. экономики",
               source=PRIMATURE),
            dm("DGDA", "Таможня / администрирование внешней торговли",
               conf="medium", source="https://dgda.gouv.cd/",
               note="Институциональный узел; персоналии сверять по указам"),
        ],
        "socio": [
            dm("Дуду Фвамба", "Министр финансов", source=PRIMATURE),
            dm("Адольф Музито", "Вице-премьер, министр бюджета", source=CIA_COD),
            dm("BCC (Banque Centrale du Congo)", "Денежно-кредитная политика / статистика",
               conf="medium", source="https://www.bcc.cd/"),
            dm("INS", "Национальная статистика", conf="medium",
               source="https://www.ins.cd/"),
        ],
        "agro": [
            dm("Мухиндо Нзанги Бутондо", "Министр сельского хозяйства и продовольственной безопасности",
               source=CIA_COD, note="Suminwa II, авг. 2025"),
            dm("Министерство сельского развития", "Сельское развитие / продбезопасность (смежный мандат)",
               conf="medium", source=PRIMATURE),
        ],
        "logistics": [
            dm("Жан-Пьер Бемба", "Вице-премьер, министр транспорта и путей сообщения",
               source=CIA_COD),
            dm("SCTP", "Порты Матади / морской экспорт",
               conf="medium", source="https://www.sctp.cd/",
               note="Оператор портовой инфраструктуры"),
            dm("SNCC", "Ж/д коридоры добычи",
               conf="medium", note="Национальная ж/д компания; состояние сети — bottleneck"),
        ],
    },
    "AGO": {
        "trade": [
            dm("Руи Мигенш де Оливейра", "Министр промышленности и торговли",
               source=AGO_GOV, as_of="2025"),
        ],
        "socio": [
            dm("Вера Давеш де Соуза", "Министр финансов", source=AGO_GOV, as_of="2025"),
            dm("BNA (Banco Nacional de Angola)", "Центральный банк",
               conf="medium", source="https://www.bna.ao/"),
        ],
        "agro": [
            dm("Исаак Франсишку Мария душ Анжуш", "Министр сельского хозяйства и лесов",
               source=AGO_GOV, as_of="2025"),
            dm("Кармен ду Сакраменту Нето", "Министр рыболовства и морских ресурсов",
               source=AGO_GOV, as_of="2025"),
        ],
        "logistics": [
            dm("Рикарду Виегаш д’Абреу", "Министр транспорта",
               source=AGO_GOV, as_of="2025"),
            dm("Lobito Corridor / CFB", "Коридор Лобиту (ж/д + порт)",
               conf="medium", note="Ключевой экспортный коридор сырья в регион ВКЛ"),
        ],
    },
    "RWA": {
        "trade": [
            dm("Министерство торговли и промышленности", "Торговая политика / AfCFTA",
               conf="medium", source="https://www.minicom.gov.rw/"),
        ],
        "socio": [
            dm("Министерство финансов и экономического планирования", "Макро / бюджет",
               conf="medium", source="https://www.minecofin.gov.rw/"),
            dm("BNR", "Национальный банк Руанды",
               conf="medium", source="https://www.bnr.rw/"),
        ],
        "agro": [
            dm("Министерство сельского хозяйства и животноводства", "АПК / продбезопасность",
               conf="medium", source="https://www.minagri.gov.rw/"),
        ],
        "logistics": [
            dm("Министерство инфраструктуры", "Транспорт / коридоры",
               conf="medium", source="https://www.mininfra.gov.rw/"),
        ],
    },
    "UGA": {
        "trade": [
            dm("Министерство торговли, промышленности и кооперативов", "Торговая политика",
               conf="medium", source="https://www.mtic.go.ug/"),
        ],
        "socio": [
            dm("Министерство финансов, планирования и экономического развития", "Макро / бюджет",
               conf="medium", source="https://www.finance.go.ug/"),
            dm("Bank of Uganda", "Центральный банк",
               conf="medium", source="https://www.bou.or.ug/"),
        ],
        "agro": [
            dm("Министерство сельского хозяйства, животноводства и рыболовства", "АПК",
               conf="medium", source="https://www.agriculture.go.ug/"),
        ],
        "logistics": [
            dm("Министерство работ и транспорта", "Транспорт / коридоры",
               conf="medium", source="https://www.works.go.ug/"),
            dm("Uganda Railways / Northern Corridor", "Ж/д и северный коридор",
               conf="low", note="Оператор/режим меняются — сверять актуальный статус"),
        ],
    },
    "TZA": {
        "trade": [
            dm("Министерство промышленности и торговли", "Торговая политика",
               conf="medium", source="https://www.mit.go.tz/"),
        ],
        "socio": [
            dm("Министерство финансов", "Макро / бюджет",
               conf="medium", source="https://www.mof.go.tz/"),
            dm("Bank of Tanzania", "Центральный банк",
               conf="medium", source="https://www.bot.go.tz/"),
        ],
        "agro": [
            dm("Министерство сельского хозяйства", "АПК",
               conf="medium", source="https://www.kilimo.go.tz/"),
        ],
        "logistics": [
            dm("Министерство работ и транспорта", "Транспорт / порты",
               conf="medium", source="https://www.mwtc.go.tz/"),
            dm("TPA (Tanzania Ports Authority)", "Порты Дар-эс-Салам / Танга",
               conf="medium", source="https://www.ports.go.tz/"),
        ],
    },
    "ZMB": {
        "trade": [
            dm("Ministry of Commerce, Trade and Industry", "Торговая политика",
               conf="medium", note="Сверять актуальное название портфеля на gov.zm"),
        ],
        "socio": [
            dm("Министерство финансов и национального планирования", "Макро / бюджет",
               conf="medium", source="https://www.mofnp.gov.zm/"),
            dm("Bank of Zambia", "Центральный банк",
               conf="medium", source="https://www.boz.zm/"),
        ],
        "agro": [
            dm("Министерство сельского хозяйства", "АПК",
               conf="medium", source="https://www.agriculture.gov.zm/"),
        ],
        "logistics": [
            dm("Министерство транспорта и логистики", "Транспорт / коридоры",
               conf="medium"),
            dm("Zambia Railways / TAZARA", "Ж/д экспорт меди",
               conf="medium", note="Связка с коридорами Дар/Лобиту"),
        ],
    },
    "COG": {
        "trade": [
            dm("Министерство торговли, снабжения и потребления", "Торговая политика",
               conf="medium"),
        ],
        "socio": [
            dm("Министерство финансов и бюджета", "Макро / бюджет",
               conf="medium"),
            dm("BEAC (национальный контур)", "Денежная политика зоны CEMAC",
               conf="low", note="Региональный ЦБ; локальные ЛПР — через Минфин"),
        ],
        "agro": [
            dm("Министерство сельского хозяйства, животноводства и рыболовства", "АПК",
               conf="medium"),
        ],
        "logistics": [
            dm("Министерство транспорта, гражданской авиации и торгового флота", "Транспорт / порты",
               conf="medium"),
            dm("Port autonome de Pointe-Noire", "Главный морской порт",
               conf="medium"),
        ],
    },
    "CAF": {
        "trade": [
            dm("Министерство торговли и промышленности", "Торговая политика",
               conf="low", note="Персоналии часто меняются — сверять указы"),
        ],
        "socio": [
            dm("Министерство финансов и бюджета", "Макро / бюджет",
               conf="low"),
        ],
        "agro": [
            dm("Министерство сельского хозяйства и сельского развития", "АПК",
               conf="low"),
        ],
        "logistics": [
            dm("Министерство транспорта и гражданской авиации", "Транспорт (без моря)",
               conf="low", note="Логистика через коридоры соседей"),
        ],
    },
    "BDI": {
        "trade": [
            dm("Министерство торговли, транспорта, промышленности и туризма", "Торговля / транспорт (смежный портфель)",
               conf="medium", note="Структура портфелей менялась — сверять актуальный кабинет"),
        ],
        "socio": [
            dm("Министерство финансов, бюджета и экономического планирования", "Макро / бюджет",
               conf="medium"),
            dm("BRB", "Banque de la République du Burundi",
               conf="medium", source="https://www.brb.bi/"),
        ],
        "agro": [
            dm("Министерство окружающей среды, сельского хозяйства и животноводства", "АПК",
               conf="medium"),
        ],
        "logistics": [
            dm("Министерство инфраструктуры, оборудования и обустройства территории", "Инфраструктура / коридоры",
               conf="low"),
        ],
    },
    "NGA": {
        "trade": [
            dm("Federal Ministry of Industry, Trade and Investment", "Торговая / промполитика",
               conf="medium", source="https://fmiti.gov.ng/"),
            dm("Nigeria Customs Service", "Таможня",
               conf="medium", source="https://customs.gov.ng/"),
        ],
        "socio": [
            dm("Federal Ministry of Finance", "Макро / бюджет",
               conf="medium", source="https://www.finance.gov.ng/"),
            dm("CBN", "Central Bank of Nigeria",
               conf="medium", source="https://www.cbn.gov.ng/"),
            dm("NBS", "National Bureau of Statistics",
               conf="medium", source="https://nigerianstat.gov.ng/"),
        ],
        "agro": [
            dm("Federal Ministry of Agriculture and Food Security", "АПК / продбезопасность",
               conf="medium", source="https://fmard.gov.ng/"),
        ],
        "logistics": [
            dm("Federal Ministry of Transportation", "Транспорт",
               conf="medium"),
            dm("NPA / ports (Lagos, Onne…)", "Портовые операторы",
               conf="medium", note="Nigeria Ports Authority и концессионеры"),
        ],
    },
    "ZAF": {
        "trade": [
            dm("Department of Trade, Industry and Competition (DTIC)", "Торговая политика",
               conf="medium", source="https://www.thedtic.gov.za/"),
            dm("SARS Customs", "Таможня",
               conf="medium", source="https://www.sars.gov.za/"),
        ],
        "socio": [
            dm("National Treasury", "Макро / бюджет",
               conf="medium", source="https://www.treasury.gov.za/"),
            dm("SARB", "South African Reserve Bank",
               conf="medium", source="https://www.resbank.co.za/"),
            dm("Stats SA", "Статистика",
               conf="medium", source="https://www.statssa.gov.za/"),
        ],
        "agro": [
            dm("Department of Agriculture, Land Reform and Rural Development", "АПК",
               conf="medium", source="https://www.dalrrd.gov.za/"),
        ],
        "logistics": [
            dm("Department of Transport", "Транспортная политика",
               conf="medium", source="https://www.transport.gov.za/"),
            dm("Transnet", "Порты / ж/д / трубопроводы",
               conf="medium", source="https://www.transnet.net/"),
        ],
    },
    "EGY": {
        "trade": [
            dm("Ministry of Trade and Industry", "Торговая политика",
               conf="medium", source="https://www.mti.gov.eg/"),
        ],
        "socio": [
            dm("Ministry of Finance", "Макро / бюджет",
               conf="medium", source="https://mof.gov.eg/"),
            dm("CBE", "Central Bank of Egypt",
               conf="medium", source="https://www.cbe.org.eg/"),
        ],
        "agro": [
            dm("Ministry of Agriculture and Land Reclamation", "АПК",
               conf="medium", source="https://moa.gov.eg/"),
        ],
        "logistics": [
            dm("Ministry of Transport", "Транспорт / Суэц (смежно)",
               conf="medium"),
            dm("Suez Canal Authority", "Суэцкий канал",
               conf="medium", source="https://www.suezcanal.gov.eg/"),
        ],
    },
    "KEN": {
        "trade": [
            dm("State Department for Trade", "Торговая политика",
               conf="medium", source="https://www.trade.go.ke/"),
            dm("KRA Customs", "Таможня",
               conf="medium", source="https://www.kra.go.ke/"),
        ],
        "socio": [
            dm("The National Treasury", "Макро / бюджет",
               conf="medium", source="https://www.treasury.go.ke/"),
            dm("CBK", "Central Bank of Kenya",
               conf="medium", source="https://www.centralbank.go.ke/"),
            dm("KNBS", "Статистика",
               conf="medium", source="https://www.knbs.or.ke/"),
        ],
        "agro": [
            dm("Ministry of Agriculture and Livestock Development", "АПК",
               conf="medium", source="https://kilimo.go.ke/"),
        ],
        "logistics": [
            dm("Ministry of Roads and Transport", "Транспорт / коридоры",
               conf="medium"),
            dm("KPA / Port of Mombasa", "Главный порт Восточной Африки",
               conf="medium", source="https://www.kpa.co.ke/"),
        ],
    },
    "MAR": {
        "trade": [
            dm("Ministère de l'Industrie et du Commerce", "Торговая / промполитика",
               conf="medium", source="https://www.mcinet.gov.ma/"),
        ],
        "socio": [
            dm("Ministère de l'Économie et des Finances", "Макро / бюджет",
               conf="medium", source="https://www.finances.gov.ma/"),
            dm("Bank Al-Maghrib", "Центральный банк",
               conf="medium", source="https://www.bkam.ma/"),
        ],
        "agro": [
            dm("Ministère de l'Agriculture, de la Pêche Maritime…", "АПК / рыболовство",
               conf="medium", source="https://www.agriculture.gov.ma/"),
        ],
        "logistics": [
            dm("Ministère du Transport et de la Logistique", "Транспорт / логистика",
               conf="medium"),
            dm("ANP / Tanger Med", "Порты",
               conf="medium", note="Tanger Med — ключевой хаб"),
        ],
    },
    "MOZ": {
        "trade": [
            dm("Ministério da Indústria e Comércio", "Торговая политика",
               conf="medium"),
        ],
        "socio": [
            dm("Ministério da Economia e Finanças", "Макро / бюджет",
               conf="medium"),
            dm("Banco de Moçambique", "Центральный банк",
               conf="medium", source="https://www.bancomoc.mz/"),
        ],
        "agro": [
            dm("Ministério da Agricultura e Desenvolvimento Rural", "АПК",
               conf="medium"),
        ],
        "logistics": [
            dm("Ministério dos Transportes e Comunicações", "Транспорт / коридоры",
               conf="medium"),
            dm("CFM / порты Maputo–Beira–Nacala", "Ж/д и портовые коридоры",
               conf="medium"),
        ],
    },
    "ETH": {
        "trade": [
            dm("Ministry of Trade and Regional Integration", "Торговая политика",
               conf="medium"),
        ],
        "socio": [
            dm("Ministry of Finance", "Макро / бюджет",
               conf="medium"),
            dm("National Bank of Ethiopia", "Центральный банк",
               conf="medium", source="https://nbe.gov.et/"),
        ],
        "agro": [
            dm("Ministry of Agriculture", "АПК",
               conf="medium"),
        ],
        "logistics": [
            dm("Ministry of Transport and Logistics", "Транспорт (без моря)",
               conf="medium", note="Выход к морю через Джибути"),
            dm("Ethiopian Railways / Djibouti corridor", "Коридор к порту Джибути",
               conf="medium"),
        ],
    },
    "GHA": {
        "trade": [
            dm("Ministry of Trade and Industry", "Торговая политика",
               conf="medium", source="https://www.moti.gov.gh/"),
        ],
        "socio": [
            dm("Ministry of Finance", "Макро / бюджет",
               conf="medium", source="https://mofep.gov.gh/"),
            dm("Bank of Ghana", "Центральный банк",
               conf="medium", source="https://www.bog.gov.gh/"),
        ],
        "agro": [
            dm("Ministry of Food and Agriculture", "АПК",
               conf="medium", source="https://mofa.gov.gh/"),
        ],
        "logistics": [
            dm("Ministry of Transport", "Транспорт",
               conf="medium"),
            dm("GPHA / Port of Tema", "Порты",
               conf="medium"),
        ],
    },
    "SEN": {
        "trade": [
            dm("Ministère du Commerce, de la Consommation et des PME", "Торговая политика",
               conf="medium"),
        ],
        "socio": [
            dm("Ministère des Finances et du Budget", "Макро / бюджет",
               conf="medium"),
            dm("BCEAO (контур UEMOA)", "Региональный ЦБ",
               conf="low", note="Нац. ЛПР — через Минфин / национальное казначейство"),
        ],
        "agro": [
            dm("Ministère de l'Agriculture, de la Souveraineté alimentaire…", "АПК",
               conf="medium"),
        ],
        "logistics": [
            dm("Ministère des Infrastructures, des Transports terrestres…", "Транспорт",
               conf="medium"),
            dm("PAD / Port de Dakar", "Главный порт",
               conf="medium"),
        ],
    },
    "CIV": {
        "trade": [
            dm("Ministère du Commerce et de l'Industrie", "Торговая политика",
               conf="medium"),
        ],
        "socio": [
            dm("Ministère de l'Économie, du Plan et des Finances", "Макро / бюджет",
               conf="medium"),
            dm("BCEAO (контур UEMOA)", "Региональный ЦБ",
               conf="low"),
        ],
        "agro": [
            dm("Ministère d'État, Ministère de l'Agriculture…", "АПК / какао-контур",
               conf="medium"),
            dm("Conseil Café-Cacao", "Регулирование какао/кофе",
               conf="medium"),
        ],
        "logistics": [
            dm("Ministère des Transports", "Транспорт",
               conf="medium"),
            dm("Port autonome d'Abidjan / San-Pédro", "Порты",
               conf="medium"),
        ],
    },
}


def apply(data: list[dict]) -> tuple[int, int]:
    curated_n = 0
    gap_n = 0
    for c in data:
        iso = c.get("iso3")
        pack = CURATED.get(iso)
        if pack:
            c["tradeDecisionMakers"] = pack["trade"]
            if c.get("socioeconomics") is not None:
                c["socioeconomics"]["decisionMakers"] = pack["socio"]
            if c.get("agriculture") is not None:
                c["agriculture"]["decisionMakers"] = pack["agro"]
            if c.get("logistics") is not None:
                c["logistics"]["decisionMakers"] = pack["logistics"]
            curated_n += 1
        else:
            c["tradeDecisionMakers"] = list(GAP)
            if c.get("socioeconomics") is not None:
                c["socioeconomics"]["decisionMakers"] = list(GAP)
            if c.get("agriculture") is not None:
                c["agriculture"]["decisionMakers"] = list(GAP)
            if c.get("logistics") is not None:
                c["logistics"]["decisionMakers"] = list(GAP)
            gap_n += 1
    return curated_n, gap_n


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--apply", action="store_true")
    args = ap.parse_args()
    data = json.loads(SRC.read_text(encoding="utf-8"))
    curated_n, gap_n = apply(data)
    print(f"curated={curated_n} gap={gap_n} total={len(data)}")
    if not args.apply:
        print("dry-run (pass --apply to write)")
        return
    text = json.dumps(data, ensure_ascii=False, indent=2) + "\n"
    SRC.write_text(text, encoding="utf-8")
    PUBLIC.write_text(text, encoding="utf-8")
    print(f"wrote {SRC} and {PUBLIC}")


if __name__ == "__main__":
    main()

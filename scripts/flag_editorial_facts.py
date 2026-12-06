#!/usr/bin/env python3
"""Помечает «Интересные факты» без собственного URL.

Дата — день пометки (URL отсутствует), не подтверждение содержания.
Факты со ссылкой не получают эту пометку.
"""
from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
COUNTRIES = ROOT / "src/data/countries.json"
FLAGGED = "2026-12-06"


def main() -> None:
    countries = json.loads(COUNTRIES.read_text())
    total = 0
    flagged = 0
    for country in countries:
        for fact in country.get("interestingFacts") or []:
            total += 1
            url = (fact.get("sourceUrl") or "").strip()
            if url:
                fact.pop("factStatus", None)
                continue
            fact["factStatus"] = "editorial"
            fact["checkedAt"] = FLAGGED
            flagged += 1
    COUNTRIES.write_text(json.dumps(countries, ensure_ascii=False, indent=2) + "\n")
    print(f"interesting {total}, editorial {flagged}")
    if total != 231 or flagged != 115:
        raise SystemExit(f"expected 115 of 231, got {flagged} of {total}")


if __name__ == "__main__":
    main()

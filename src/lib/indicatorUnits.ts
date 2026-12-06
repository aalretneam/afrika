/** Единица показателя по коду WDI. Одинакова в карточке, на карте и в PDF. */

const BY_CODE: Record<string, string> = {
  'LP.LPI.OVRL.XQ': 'баллы (1–5)',
  'AG.CON.FERT.ZS': 'кг/га',
  'IS.SHP.GOOD.TU': 'TEU',
  'SP.DYN.LE00.IN': 'лет',
}

export function indicatorCode(sourceUrl?: string): string | null {
  const m = sourceUrl?.match(/indicator\/([A-Z0-9.]+)/i)
  return m?.[1] ?? null
}

export function unitForIndicator(code: string | null | undefined): string | null {
  if (!code) return null
  return BY_CODE[code] ?? null
}

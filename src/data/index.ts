import raw from './countries.json'
import sourcesMeta from './sources.json'
import type { CountryProfile } from '../types'
import { AFRICA_ISO } from './africaIso'

export const countries = raw as CountryProfile[]
export const sources = sourcesMeta

export const byIso3 = new Map(countries.map((c) => [c.iso3, c]))
export const byIsoNumeric = new Map(countries.map((c) => [c.isoNumeric, c]))

export function resolveCountry(isoNumeric: string): CountryProfile | null {
  const known = byIsoNumeric.get(isoNumeric)
  if (known) return known
  const meta = AFRICA_ISO[isoNumeric]
  if (!meta) return null
  return {
    iso3: meta.iso3,
    isoNumeric,
    nameRu: meta.nameRu,
    nameEn: meta.iso3,
    dataLevel: 'minimal',
    summary: 'В собранном наборе нет детальной карточки. Насыщенность заливки на карте отражает объём данных в карточке.',
    defenseBudget: [
      { year: 2022, usdMillion: null, note: 'Нет данных' },
      { year: 2023, usdMillion: null, note: 'Нет данных' },
      { year: 2024, usdMillion: null, note: 'Нет данных' },
      { year: 2025, usdMillion: null, note: 'Нет данных' },
    ],
    suppliers: [{ country: '—', items: 'Нет данных', confidence: 'none' }],
    products: ['Нет данных'],
    economy: [{ label: 'Экономика', value: 'Нет данных в наборе приложения' }],
    trade: [{ role: 'export', partners: 'Нет данных' }],
    cooperationTop5: Array.from({ length: 5 }, (_, i) => ({
      rank: i + 1,
      country: '—',
      kind: 'trade' as const,
      exportValue: 'нет данных',
      importValue: 'нет данных',
      turnover: 'нет данных',
      tradeGoods: 'нет данных',
      militaryProducts: 'нет данных',
      confidence: 'none' as const,
    })),
    energy: {
      summary: 'Нет данных по энергетике в наборе.',
      oilProduction: 'нет данных',
      gasProduction: 'нет данных',
      reserves: 'нет данных',
      exploration: 'нет данных',
      exportShare: 'нет данных',
      minerals: 'нет данных',
      electricity: 'нет данных',
      infrastructure: 'нет данных',
      buyers: [{ name: '—', role: 'нет данных', confidence: 'none' }],
      suppliers: [{ name: '—', role: 'нет данных', confidence: 'none' }],
      keyProjects: [{ name: '—', status: 'нет данных' }],
      decisionMakers: [{ name: '—', role: 'нет данных', confidence: 'none' }],
      facts: [{ label: 'Статус', value: 'нет данных' }],
      confidence: 'none',
      sources: ['Карточка-заглушка'],
    },
    decisionMakers: [
      {
        name: '—',
        role: 'Нет подтверждённых записей в наборе',
        confidence: 'none',
      },
    ],
    agreements: [
      { title: 'Соглашения ВТС', status: 'Нет данных', confidence: 'none' },
    ],
    sources: ['Карточка-заглушка'],
    interestingFacts: [
      {
        label: 'Статус карточки',
        value: 'Минимальная заглушка — детального набора по стране в приложении нет',
      },
    ],
  }
}

export function formatUsdMillion(
  v: number | null | undefined,
  locale: 'ru' | 'en' = 'ru',
): string {
  if (v == null) return locale === 'en' ? 'no data' : 'нет данных'
  if (v >= 1000) {
    const b = v / 1000
    const n = b >= 10 ? b.toFixed(0) : b.toFixed(1)
    return locale === 'en' ? `$${n} bn` : `$${n} млрд`
  }
  return locale === 'en' ? `$${Math.round(v)} m` : `$${Math.round(v)} млн`
}

export function confidenceLabel(
  c: string,
  locale: 'ru' | 'en' = 'ru',
): string {
  if (locale === 'en') {
    switch (c) {
      case 'high':
        return 'high'
      case 'medium':
        return 'medium'
      case 'low':
        return 'low'
      default:
        return 'no data'
    }
  }
  switch (c) {
    case 'high':
      return 'высокая'
    case 'medium':
      return 'средняя'
    case 'low':
      return 'низкая'
    default:
      return 'нет данных'
  }
}

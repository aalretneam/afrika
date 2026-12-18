import { AFRICA_ISO } from '../data/africaIso'
import { zmbMarkets, type CivilMarket } from '../content/zmbMarkets'
import { drcMarkets } from '../content/drcMarkets'
import { namMarkets } from '../content/namMarkets'
import { zmbProjects, type CivilProject } from '../content/zmbProjects'
import { drcProjects } from '../content/drcProjects'
import { namProjects } from '../content/namProjects'
import { fingerprint, stats, type Mode, type Pack } from './model'
import { evaluate, type Values } from './scenarios'

export const africa = Object.values(AFRICA_ISO).sort((a, b) => a.nameRu.localeCompare(b.nameRu, 'ru'))
export const countryName = (iso: string) => africa.find((c) => c.iso3 === iso)?.nameRu ?? iso
export const free: Record<string, Pack> = Object.fromEntries(
  ['ZMB', 'COD', 'NAM'].map((country) => [
    country,
    {
      country,
      asOf: country === 'ZMB' ? '2026-12-17' : '2026-12-18',
      markets: country === 'ZMB' ? zmbMarkets : country === 'COD' ? drcMarkets : namMarkets,
      projects: country === 'ZMB' ? zmbProjects : country === 'COD' ? drcProjects : namProjects,
    },
  ]),
)
export const isFree = (iso: string) => Object.hasOwn(free, iso)
export type Item = CivilProject | CivilMarket
export const itemId = (item: Item) => ('hs' in item ? 'hs-' + item.hs : 'project-' + item.id)
export const itemLabel = (item: Item) => ('hs' in item ? 'HS ' + item.hs + ' · ' : '') + item.name
export type Snapshot = { mode: Mode; values: Values; limits: Values }
export type Watched = { id: string; name: string; before: string; updated: string; scenario?: Snapshot }
export function observe(item: Item, asOf: string, scenario?: Snapshot): Watched {
  return { id: itemId(item), name: itemLabel(item), before: fingerprint(item), updated: asOf, scenario }
}
export function watchAlert(w: Watched, item?: Item) {
  if (!item) return 'Запись отсутствует в новом выпуске'
  if (w.before !== fingerprint(item)) return 'Обновились данные источника'
  if (w.scenario) {
    const { mode, values, limits } = w.scenario
    const r = evaluate(mode, values, limits)
    if (!r) return 'Нужно заново заполнить расчёт'
    if (!r.result.match) return 'Расчёт за пределами условий'
  }
  return null
}
export function readWatch(key: string): Watched[] {
  try {
    const a = JSON.parse(localStorage.getItem(key) ?? '[]')
    if (!Array.isArray(a)) return []
    return a.filter(
      (x) =>
        x &&
        [x.id, x.name, x.before, x.updated].every((v) => typeof v === 'string') &&
        (!x.scenario ||
          (['trade', 'invest'].includes(x.scenario.mode) &&
            x.scenario.limits &&
            x.scenario.values &&
            Object.values({ ...x.scenario.limits, ...x.scenario.values }).every(
              (v) => typeof v === 'string',
            ))),
    )
  } catch {
    return []
  }
}
export function contextFor(hs: string): string[] {
  return (
    (
      {
        '841370': ['Сельское хозяйство', 'Водоснабжение'],
        '842121': ['Водоснабжение'],
        '842482': ['Сельское хозяйство'],
        '854143': ['Энергетика'],
        '843710': ['Сельское хозяйство'],
        '843780': ['Сельское хозяйство'],
        '843351': ['Сельское хозяйство'],
        '841850': ['Сельское хозяйство'],
        '843420': ['Сельское хозяйство'],
        '401110': ['Логистика'],
        '630533': ['Сельское хозяйство'],
      } as Record<string, string[]>
    )[hs] ?? []
  )
}

export function chooseMarkets(
  markets: CivilMarket[],
  query: string,
  sector: string,
  sort: string,
  onlyMore: boolean,
) {
  const q = query.trim().toLowerCase()
  const val = (m: CivilMarket) => {
    const s = stats(m)
    if (sort === 'growth') return s.growth ?? -Infinity
    if (sort === 'mass') return s.mass ?? -Infinity
    if (sort === 'hhi') return m.hhi === null ? -Infinity : -m.hhi
    return s.last.usd
  }
  return markets
    .filter(
      (m) =>
        (!sector || m.sector === sector) &&
        (m.hs + ' ' + m.name + ' ' + m.sector).toLowerCase().includes(q) &&
        (!onlyMore ||
          ((stats(m).growth ?? 0) > 0 && (stats(m).mass ?? 0) > 0 && !stats(m).unusualWeight)),
    )
    .sort((a, b) => val(b) - val(a) || a.hs.localeCompare(b.hs))
}

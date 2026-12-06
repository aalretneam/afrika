import { isEstablishedFact } from '../lib/claims'
import type { CountryProfile } from '../types'

function isEmpty(v: string | null | undefined): boolean {
  if (v == null) return true
  const t = v.trim().toLowerCase()
  return (
    t === '' ||
    t === '—' ||
    t === '-' ||
    t === 'нет данных' ||
    t.startsWith('нет данных') ||
    t.includes('нет данных в наборе') ||
    t.includes('карточка-заглушка')
  )
}

/** Сколько «живой» информации в карточке (чем выше — тем насыщеннее заливка). */
export function dataRichness(c: CountryProfile | null | undefined): number {
  if (!c) return 0
  let n = 0

  n += c.defenseBudget.filter((b) => b.usdMillion != null).length
  n += c.suppliers.filter(
    (s) => s.confidence !== 'none' && !isEmpty(s.country) && s.country !== '—',
  ).length
  n += c.products.filter((p) => !isEmpty(p)).length
  n += c.economy.filter((e) => !isEmpty(e.value)).length
  n += c.trade.filter((t) => !isEmpty(t.partners)).length
  n += (c.cooperationTop5 ?? []).filter(
    (p) => p.confidence !== 'none' && !isEmpty(p.country) && p.country !== '—',
  ).length

  const socio = c.socioeconomics
  if (socio) {
    if (!isEmpty(socio.summary)) n += 2
    n += (socio.facts ?? []).filter((f) => !isEmpty(f.value)).length
    n += (socio.series ?? []).filter((s) => (s.points?.length ?? 0) >= 2).length
    n += Math.min(socio.exportPartnerBars?.length ?? 0, 5)
    n += Math.min(socio.commodityBars?.length ?? 0, 3)
    n += (socio.decisionMakers ?? []).filter(
      (d) => d.confidence !== 'none' && !isEmpty(d.name) && d.name !== '—',
    ).length
  }

  n += (c.tradeDecisionMakers ?? []).filter(
    (d) => d.confidence !== 'none' && !isEmpty(d.name) && d.name !== '—',
  ).length

  const e = c.energy
  if (e) {
    const fields = [
      e.oilProduction,
      e.gasProduction,
      e.reserves,
      e.exploration,
      e.exportShare,
      e.minerals,
      e.electricity,
      e.infrastructure,
    ]
    n += fields.filter((x) => !isEmpty(x)).length
    if (!isEmpty(e.summary) && !e.summary.toLowerCase().includes('нет данных')) n += 2
    n += (e.facts ?? []).filter((f) => !isEmpty(f.value)).length
    n += (e.buyers ?? []).filter(
      (a) => a.confidence !== 'none' && !isEmpty(a.name) && a.name !== '—',
    ).length
    n += (e.suppliers ?? []).filter(
      (a) => a.confidence !== 'none' && !isEmpty(a.name) && a.name !== '—',
    ).length
    n += (e.keyProjects ?? []).filter((p) => !isEmpty(p.name) && p.name !== '—').length
    n += (e.decisionMakers ?? []).filter(
      (d) => d.confidence !== 'none' && !isEmpty(d.name) && d.name !== '—',
    ).length
  }

  n += c.decisionMakers.filter(
    (d) => d.confidence !== 'none' && !isEmpty(d.name) && d.name !== '—',
  ).length
  n += c.agreements.filter(
    (a) => a.confidence !== 'none' && !isEmpty(a.title),
  ).length
  n += (c.marketNeeds ?? []).length
  n += (c.marketChannels ?? []).length
  n += (c.redFlags ?? []).length
  const ag = c.agriculture
  if (ag) {
    if (!isEmpty(ag.summary)) n += 2
    n += [ag.crops, ag.foodExport, ag.foodImport, ag.fertilizers, ag.risks].filter(
      (x) => !isEmpty(x),
    ).length
    n += (ag.facts ?? []).filter((f) => !isEmpty(f.value)).length
    n += (ag.decisionMakers ?? []).filter(
      (d) => d.confidence !== 'none' && !isEmpty(d.name) && d.name !== '—',
    ).length
  }

  const lg = c.logistics
  if (lg) {
    if (!isEmpty(lg.summary)) n += 2
    n += (lg.ports ?? []).filter((p) => !isEmpty(p.name)).length
    n += (lg.corridors ?? []).filter((p) => !isEmpty(p.name)).length
    n += (lg.rail ?? []).filter((p) => !isEmpty(p.name)).length
    n += (lg.bottlenecks ?? []).length
    if (!isEmpty(lg.miningOilLink)) n += 1
    n += (lg.facts ?? []).filter((f) => !isEmpty(f.value)).length
    n += (lg.decisionMakers ?? []).filter(
      (d) => d.confidence !== 'none' && !isEmpty(d.name) && d.name !== '—',
    ).length
  }

  const fx = c.currency
  if (fx) {
    if (!isEmpty(fx.summary)) n += 2
    n += (fx.series ?? []).filter((s) => (s.points?.length ?? 0) >= 2).length
    n += Math.min(fx.factors?.length ?? 0, 5)
    n += (fx.facts ?? []).filter((f) => !isEmpty(f.value)).length
    n += (fx.decisionMakers ?? []).filter(
      (d) => d.confidence !== 'none' && !isEmpty(d.name) && d.name !== '—',
    ).length
  }

  n += (c.interestingFacts ?? []).filter(
    (f) => isEstablishedFact(f) && !isEmpty(f.value),
  ).length * 2
  n += Math.min(
    (c.sources ?? []).filter((s) => !s.toLowerCase().includes('заглушка')).length,
    6,
  )
  if (
    c.summary &&
    c.summary.length > 60 &&
    !c.summary.toLowerCase().includes('нет детальной карточки')
  ) {
    n += 2
  }

  return n
}

/** Норма 0…1 относительно потолка «богатой» карточки. */
export function richnessNorm(score: number, ceiling = 70): number {
  return Math.max(0, Math.min(1, score / ceiling))
}

/**
 * Одна палитра (зелёный/мятный): мало данных → слабее, много → насыщеннее.
 * t ∈ [0, 1]; theme влияет на яркость подложки карты.
 */
export function fillFromRichness(t: number, theme: 'light' | 'dark' = 'light'): string {
  const h = 158
  if (theme === 'light') {
    const s = 28 + t * 42
    const l = 88 - t * 42
    return `hsl(${h} ${s}% ${l}%)`
  }
  const s = 22 + t * 38
  const l = 11 + t * 30
  return `hsl(${h} ${s}% ${l}%)`
}

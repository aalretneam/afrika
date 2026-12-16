import type { CivilMarket } from '../content/zmbMarkets'
import type { CivilProject } from '../content/zmbProjects'

export type Pack = { country: string; asOf: string; projects: CivilProject[]; markets: CivilMarket[] }
export type Mode = 'trade' | 'invest'
export type Criteria = { budget: number; margin: number; period: number }
export const starting: Criteria = { budget: 100000, margin: 20, period: 180 }

export type Deal = {
  qty: number
  price: number
  goods: number
  freight: number
  insurance: number
  duty: number
  surcharge: number
  excise: number
  vat: number
  deductible: number
  delivery: number
  fees: number
  finance: number
  days: number
  fx: number
}
export const sample: Deal = {
  qty: 10000,
  price: 1.9,
  goods: 8000,
  freight: 1900,
  insurance: 100,
  duty: 25,
  surcharge: 10,
  excise: 0,
  vat: 16,
  deductible: 100,
  delivery: 700,
  fees: 592.9,
  finance: 0,
  days: 90,
  fx: 0,
}
export type Rental = {
  asset: number
  setup: number
  reserve: number
  rent: number
  utilization: number
  monthly: number
  debt: number
  fx: number
}
export const rentalExample: Rental = {
  asset: 22000,
  setup: 3000,
  reserve: 2000,
  rent: 2500,
  utilization: 75,
  monthly: 850,
  debt: 0,
  fx: 0,
}
export function deal(d: Deal, goal: Criteria) {
  const border = d.goods + d.freight + d.insurance
  const duty = (border * d.duty) / 100
  const extra = (border * d.surcharge) / 100
  const vat = ((border + duty + extra + d.excise) * d.vat) / 100
  const credit = (vat * d.deductible) / 100
  const cash = border + duty + extra + d.excise + vat + d.delivery + d.fees
  const finance = (((cash * d.finance) / 100) * d.days) / 365
  const capital = cash + finance
  const cost = capital - credit
  const sales = (d.qty * d.price) / (1 + d.fx / 100)
  const profit = sales - cost
  const margin = (100 * profit) / sales
  const breakeven = (cost / d.qty) * (1 + d.fx / 100)
  const required = Math.ceil((breakeven / (1 - goal.margin / 100) - 1e-10) * 100) / 100
  const buffer = sales * (1 - goal.margin / 100) - cost
  const match = capital <= goal.budget && buffer >= -1e-7 && d.days <= goal.period
  return {
    border,
    duty,
    extra,
    vat,
    credit,
    cash,
    finance,
    capital,
    cost,
    sales,
    profit,
    margin,
    breakeven,
    required,
    buffer,
    match,
    roi: capital ? (100 * profit) / capital : null,
  }
}
export function rental(d: Rental, goal: Criteria) {
  const capital = d.asset + d.setup + d.reserve
  const capacity = d.rent / (1 + d.fx / 100)
  const income = (capacity * d.utilization) / 100
  const net = income - d.monthly - d.debt
  const margin = income ? (100 * net) / income : null
  const months = net > 0 ? capital / net : null
  const breakeven = (100 * (d.monthly + d.debt)) / capacity
  const required = (100 * (d.monthly + d.debt + capital / goal.period)) / capacity
  return {
    capital,
    income,
    net,
    months,
    margin,
    required,
    breakeven,
    annual: (1200 * net) / capital,
    match:
      capital <= goal.budget &&
      months !== null &&
      months <= goal.period &&
      margin !== null &&
      margin >= goal.margin,
  }
}
export function stats(m: CivilMarket) {
  const last = m.series.at(-1)!
  const previous = m.series.find((y) => y.year === last.year - 1)
  const base = m.series.length >= 3 ? m.series[0] : undefined
  const change = (v: number, before?: number | null) =>
    before && before > 0 ? (v / before - 1) * 100 : null
  const growth = change(last.usd, previous?.usd)
  const mass =
    last.kg && previous?.kg && !last.estimated && !previous.estimated
      ? change(last.kg, previous.kg)
      : null
  const unit = last.kg && !last.estimated ? last.usd / last.kg : null
  const cagr =
    base && base.usd > 0 ? 100 * ((last.usd / base.usd) ** (1 / (last.year - base.year)) - 1) : null
  const unusualWeight =
    unit !== null && previous?.kg && previous.usd > 0 && !previous.estimated
      ? Math.abs(Math.log(unit / (previous.usd / previous.kg))) >= Math.log(3)
      : false
  return { last, previous, growth, mass, unit, cagr, base, unusualWeight }
}

export function fingerprint(o: CivilMarket | CivilProject) {
  return 'hs' in o
    ? JSON.stringify([
        o.name,
        o.sector,
        o.series,
        o.hhi,
        o.supplierCount,
        o.partners,
        o.note,
        o.check,
        o.url,
        o.seriesUrl,
        o.partnerUrl,
      ])
    : JSON.stringify([
        o.name,
        o.sector,
        o.location,
        o.sponsor,
        o.stage,
        o.date,
        o.amountUSD,
        o.amountLabel,
        o.timeline,
        o.summary,
        o.opportunity,
        o.check,
        o.source,
        o.url,
      ])
}
export function linkSafe(url: unknown) {
  if (typeof url !== 'string') return false
  try {
    const u = new URL(url)
    return u.protocol === 'https:' && !u.username && !u.password
  } catch {
    return false
  }
}

export function validPack(obj: unknown, iso: string): obj is Pack {
  if (!obj || typeof obj !== 'object') return false
  const p = obj as Pack
  const text = (v: unknown) => typeof v === 'string' && v.trim().length > 0
  const date = (v: string) =>
    typeof v === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(v) &&
    Number.isFinite(Date.parse(v)) &&
    new Date(v).toISOString().slice(0, 10) === v
  const positive = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v >= 0
  return (
    p.country === iso &&
    date(p.asOf) &&
    Array.isArray(p.markets) &&
    Array.isArray(p.projects) &&
    p.markets.length > 0 &&
    p.projects.length > 0 &&
    p.markets.every(
      (m) =>
        m &&
        typeof m.hs === 'string' &&
        /^\d{4}(?:\d{2})?$/.test(m.hs) &&
        [m.name, m.sector, m.note, m.check].every(text) &&
        linkSafe(m.url) &&
        (linkSafe(m.partnerUrl) ||
          (m.partnerUrl === '' &&
            m.partners?.length === 0 &&
            m.supplierCount === null &&
            m.hhi === null)) &&
        (m.seriesUrl === undefined || linkSafe(m.seriesUrl)) &&
        (m.hhi === null || (positive(m.hhi) && m.hhi <= 10000)) &&
        (m.supplierCount === null || (Number.isInteger(m.supplierCount) && m.supplierCount >= 0)) &&
        Array.isArray(m.partners) &&
        m.partners.every((x) => x && text(x.name) && positive(x.share) && x.share <= 100) &&
        m.partners.reduce((sum, x) => sum + x.share, 0) <= 100.02 &&
        Array.isArray(m.series) &&
        m.series.length >= 2 &&
        m.series.every(
          (x, i) =>
            x &&
            Number.isInteger(x.year) &&
            x.year > 1900 &&
            x.year <= Number(p.asOf.slice(0, 4)) &&
            positive(x.usd) &&
            (x.kg === null || positive(x.kg)) &&
            typeof x.estimated === 'boolean' &&
            (!i || x.year > m.series[i - 1].year),
        ),
    ) &&
    p.projects.every(
      (x) =>
        x &&
        [
          x.id,
          x.name,
          x.sector,
          x.location,
          x.stage,
          x.amountLabel,
          x.sponsor,
          x.timeline,
          x.summary,
          x.opportunity,
          x.check,
          x.source,
        ].every(text) &&
        date(x.date) &&
        x.date <= p.asOf &&
        linkSafe(x.url) &&
        (x.amountUSD === null || positive(x.amountUSD)),
    ) &&
    new Set(p.markets.map((x) => x.hs)).size === p.markets.length &&
    new Set(p.projects.map((x) => x.id)).size === p.projects.length
  )
}

export const number = (v: number, digits = 1) =>
  v.toLocaleString('ru-RU', { maximumFractionDigits: digits })
export const dollars = (v: number, digits = 0) => (v < 0 ? '−' : '') + '$' + number(Math.abs(v), digits)
export function amount(v: number) {
  if (v >= 1e9) return dollars(v / 1e9, 2) + ' млрд'
  if (v >= 1e6) return dollars(v / 1e6, 2) + ' млн'
  if (v >= 1e3) return dollars(v / 1e3, 1) + ' тыс.'
  return dollars(v)
}
export const pct = (v: number | null, signed = true) =>
  v === null ? 'н/д' : (signed && v > 0 ? '+' : '') + number(v) + '%'
export const dateRu = (d: string) =>
  new Date(d + 'T00:00:00Z').toLocaleDateString('ru-RU', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })

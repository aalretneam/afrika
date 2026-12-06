/**
 * Одна запись на число: территория, показатель, направление, период, версия.
 * Значения только из уже лежащих в countries.json рядов — скрипт ничего не оценивает.
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

export const SERIES_UNIT = {
  gdpUsd: 'USD',
  gdpPpp: 'PPP USD',
  gdpPerCapita: 'USD/чел.',
  population: 'чел.',
  unemployment: '%',
  inflation: '%/год',
  lifeExpectancy: 'лет',
  urbanisation: '%',
  electricity: '%',
  milex: 'USD',
  hdi: 'индекс 0–1',
}

export const CODE_UNIT = {
  'LP.LPI.OVRL.XQ': 'баллы (1–5)',
  'AG.CON.FERT.ZS': 'кг/га',
  'IS.SHP.GOOD.TU': 'TEU',
  'SP.DYN.LE00.IN': 'лет',
}

const WDI_RELEASE = 'WDI-2026-11-11'
const PARTNER_VERSION = 'BACI-HS92-2022'

const COMMODITY = {
  'TX.VAL.FUEL.ZS.UN': 'commodity.fuel',
  'TX.VAL.FOOD.ZS.UN': 'commodity.food',
  'TX.VAL.MMTL.ZS.UN': 'commodity.metals',
  'TM.VAL.FUEL.ZS.UN': 'commodity.fuel',
  'TM.VAL.FOOD.ZS.UN': 'commodity.food',
  'TM.VAL.MMTL.ZS.UN': 'commodity.metals',
}

function indicatorCode(url) {
  const m = url?.match(/indicator\/([A-Z0-9.]+)/i)
  return m?.[1] ?? null
}

function versionForUrl(url) {
  const u = url || ''
  if (u.includes('ourworldindata.org')) return 'OWID-HDI'
  if (u.includes('worldbank.org')) return WDI_RELEASE
  if (u.includes('sipri.org')) return 'SIPRI'
  if (u.includes('oec.world')) return PARTNER_VERSION
  if (!u) return 'unspecified'
  try {
    return new URL(u).host
  } catch {
    return 'unspecified'
  }
}

function releaseForVersion(version, note) {
  if (version === WDI_RELEASE) return 'WDI, выпуск 11.11.2026'
  if (version === 'OWID-HDI') return 'UNDP via Our World in Data'
  if (version === 'SIPRI') return 'SIPRI'
  if (version === 'SIPRI-FS') return 'SIPRI Fact Sheet'
  if (version === PARTNER_VERSION) return 'BACI HS92 via OEC, 2022'
  if (note && note.trim()) return note.trim()
  return version
}

function seriesIdForLabel(label) {
  const l = label || ''
  if (/ВВП \(текущие USD\)/i.test(l) || /^Nominal GDP$/i.test(l) || /^Номинальный ВВП$/i.test(l)) return 'gdpUsd'
  if (/ВВП PPP/i.test(l)) return 'gdpPpp'
  if (/ВВП на душу/i.test(l)) return 'gdpPerCapita'
  if (/^Население$/i.test(l) || /^Population$/i.test(l)) return 'population'
  if (/Безработица/i.test(l)) return 'unemployment'
  if (/Инфляция CPI/i.test(l)) return 'inflation'
  if (/продолжительность жизни/i.test(l)) return 'lifeExpectancy'
  if (/Городское население/i.test(l)) return 'urbanisation'
  if (/Доступ к электроэнергии|Electricity access/i.test(l)) return 'electricity'
  if (/Военные расходы|Military expenditure|\bMilex\b/i.test(l)) return 'milex'
  if (/\bHDI\b/i.test(l)) return 'hdi'
  if (/LCU за 1 USD|Изменение к USD/i.test(l)) return 'fxUsd'
  return null
}

function directionForCode(code) {
  if (!code) return 'none'
  if (code.startsWith('TM.') || code.startsWith('NE.IMP')) return 'import'
  if (code.startsWith('TX.') || code.startsWith('NE.EXP')) return 'export'
  return 'none'
}

function isCleanNumeric(segment) {
  if (/нет данных/i.test(segment)) return false
  const rest = segment
    .replace(/[≈~∼]/g, '')
    .replace(/[$€£]/g, '')
    .replace(/[-+]/g, '')
    .replace(/\d[\d\s\u00a0\u202f.,]*/g, '')
    .replace(/%/g, '')
    .replace(/трлн|млрд|млн|тыс\.?/gi, '')
    .replace(/лет/gi, '')
    .replace(/балл[а-яё]*/gi, '')
    .replace(/кг\/га/gi, '')
    .replace(/[\s.,;:()/]/g, '')
  return rest.length === 0
}

function parseNumericToken(raw) {
  const s = raw.trim()
  if (!s || !isCleanNumeric(s)) return null
  const m = s.match(/[-+]?\d[\d\s\u00a0\u202f.,]*/)
  if (!m) return null
  let num = m[0].replace(/[\s\u00a0\u202f]/g, '')
  if (num.includes(',') && num.includes('.')) {
    if (num.lastIndexOf(',') < num.lastIndexOf('.')) num = num.replace(/,/g, '')
    else num = num.replace(/\./g, '').replace(',', '.')
  } else if (num.includes(',')) {
    const parts = num.split(',')
    if (parts.length === 2 && parts[1].length <= 2) num = `${parts[0].replace(/\./g, '')}.${parts[1]}`
    else num = num.replace(/,/g, '')
  }
  const v = Number(num)
  if (!Number.isFinite(v)) return null
  let scale = 1
  if (/трлн/i.test(s)) scale = 1e12
  else if (/млрд/i.test(s)) scale = 1e9
  else if (/млн/i.test(s)) scale = 1e6
  else if (/тыс/i.test(s)) scale = 1e3
  return v * scale
}

function yearWindow(asOf) {
  if (!asOf) return null
  const t = String(asOf).trim()
  if (/^\d{4}-\d{2}-\d{2}/.test(t)) return null
  const range = t.match(/(\d{4})\s*[–—-]\s*(\d{4})/)
  if (range) {
    const start = Number(range[1])
    const end = Number(range[2])
    if (end < start) return null
    return { start, end }
  }
  const one = t.match(/^(\d{4})$/)
  if (!one) return null
  return { start: Number(one[1]), end: Number(one[1]) }
}

function assignYears(window, n) {
  if (!window || n < 1) return null
  if (n === 1 && window.start === window.end) return [window.start]
  if (n < 2) return null
  if (n === window.end - window.start + 1) {
    return Array.from({ length: n }, (_, i) => window.start + i)
  }
  if (n === 2 && window.end > window.start) return [window.start, window.end]
  return null
}

function unitOfSample(sample, fact) {
  if (fact?.unit) return fact.unit
  const code = indicatorCode(fact?.sourceUrl)
  if (code && CODE_UNIT[code]) return CODE_UNIT[code]
  if (/кг\/га/.test(sample)) return 'кг/га'
  if (/балл/.test(sample)) return 'баллы (1–5)'
  if (/%/.test(sample)) return '%'
  if (/лет/i.test(sample)) return 'лет'
  if (/\$|трлн|млрд|млн|тыс/i.test(sample)) return 'USD'
  return ''
}

function record(fields) {
  return {
    territory: fields.territory,
    indicator: fields.indicator,
    direction: fields.direction,
    period: String(fields.period),
    version: fields.version,
    value: fields.value,
    unit: fields.unit,
    observation_year: fields.observation_year,
    source_release: fields.source_release,
    retrieved_at: fields.retrieved_at,
    source_url: fields.source_url || '',
    status: fields.status,
    ...(fields.label ? { label: fields.label } : {}),
    ...(fields.partner_iso3 ? { partner_iso3: fields.partner_iso3 } : {}),
  }
}

function keyOf(r) {
  return [r.territory, r.indicator, r.direction, r.period, r.version].join('|')
}

export function loadInputs() {
  const countries = JSON.parse(readFileSync(join(root, 'src/data/countries.json'), 'utf8'))
  const sources = JSON.parse(readFileSync(join(root, 'src/data/sources.json'), 'utf8'))
  return { countries, sources }
}

export function buildModel(countries, sources) {
  const retrievedAt = typeof sources.updated === 'string' ? sources.updated : ''
  const records = []
  const journal = []
  const index = new Map()
  const buildErrors = []

  const push = (row) => {
    const sameNumber = records.find(
      (prev) =>
        prev.territory === row.territory &&
        prev.indicator === row.indicator &&
        prev.direction === row.direction &&
        prev.period === row.period &&
        prev.unit === row.unit &&
        prev.value === row.value &&
        prev.status === row.status,
    )
    if (sameNumber) {
      if (!sameNumber.source_url && row.source_url) {
        sameNumber.source_url = row.source_url
        sameNumber.version = row.version
        sameNumber.source_release = row.source_release
      }
      return
    }
    const key = keyOf(row)
    const prev = index.get(key)
    if (prev) {
      if (prev.value !== row.value || prev.unit !== row.unit || prev.status !== row.status) {
        buildErrors.push(
          `одна и та же запись с разными числами ${key}: ${prev.value} ${prev.unit} и ${row.value} ${row.unit}`,
        )
      }
      return
    }
    index.set(key, row)
    records.push(row)
  }

  for (const country of countries) {
    const territory = country.iso3
    const seriesLists = [
      ...(country.socioeconomics?.series ?? []),
      ...(country.currency?.series ?? []),
    ]
    for (const series of seriesLists) {
      const version = versionForUrl(series.sourceUrl)
      const unit = series.unit || ''
      for (const point of series.points ?? []) {
        push(
          record({
            territory,
            indicator: series.id,
            direction: 'none',
            period: point.year,
            version,
            value: point.value,
            unit,
            observation_year: point.year,
            source_release: releaseForVersion(version, series.note),
            retrieved_at: retrievedAt,
            source_url: series.sourceUrl || '',
            status: series.proxy ? 'estimate' : point.value == null ? 'gap' : 'reported',
            label: series.label,
          }),
        )
      }
    }

    const milexSeries = (country.socioeconomics?.series ?? []).find((s) => s.id === 'milex')
    const milexByYear = new Map((milexSeries?.points ?? []).map((p) => [p.year, p.value]))

    for (const row of country.defenseBudget ?? []) {
      const year = row.observationYear ?? row.year
      const version = versionForUrl(row.sourceUrl)
      const exact = row.exactUsd
      const fromSeries = milexByYear.get(year)
      const value = exact ?? fromSeries ?? (row.usdMillion == null ? null : row.usdMillion * 1e6)
      const already = records.some(
        (r) =>
          r.territory === territory &&
          r.indicator === 'milex' &&
          r.direction === 'none' &&
          r.period === String(year) &&
          r.value != null &&
          value != null &&
          Math.abs(r.value - value) <= 1,
      )
      if (!already) {
        push(
          record({
            territory,
            indicator: 'milex',
            direction: 'none',
            period: year,
            version,
            value,
            unit: 'USD',
            observation_year: year,
            source_release: releaseForVersion(version, row.note),
            retrieved_at: retrievedAt,
            source_url: row.sourceUrl || '',
            status: value == null ? 'gap' : 'reported',
            label: 'Военные расходы',
          }),
        )
      }

      const prev = String(row.note || '').match(
        /Прежняя подпись \(SIPRI Fact Sheet ≈\$(\d),(\d) млрд\)/,
      )
      if (prev && value != null) {
        const billions = Number(`${prev[1]}.${prev[2]}`)
        const previousValue = billions * 1e9
        const label = `≈$${prev[1]},${prev[2]} млрд`
        push(
          record({
            territory,
            indicator: 'milex',
            direction: 'none',
            period: year,
            version: 'SIPRI-FS',
            value: previousValue,
            unit: 'USD',
            observation_year: year,
            source_release: 'SIPRI Fact Sheet',
            retrieved_at: retrievedAt,
            source_url: 'https://www.sipri.org/databases/milex',
            status: 'estimate',
            label,
          }),
        )
        journal.push({
          territory,
          indicator: 'milex',
          direction: 'none',
          period: String(year),
          previous: {
            version: 'SIPRI-FS',
            value: previousValue,
            unit: 'USD',
            label,
          },
          next: {
            version,
            value,
            unit: 'USD',
          },
          basis: String(row.note),
        })
      }
    }

    for (const trade of country.trade ?? []) {
      const period = /^\d{4}$/.test(String(trade.asOf || ''))
        ? String(trade.asOf)
        : /^\d{4}$/.test(String(trade.year || ''))
          ? String(trade.year)
          : null
      for (const share of trade.partnerShares ?? []) {
        const iso = share.iso3 || ''
        const indicator = iso
          ? `trade.partner.${iso}`
          : `trade.partner.name:${share.name}`
        push(
          record({
            territory,
            indicator,
            direction: trade.role === 'import' ? 'import' : 'export',
            period: period ?? 'unknown',
            version: PARTNER_VERSION,
            value: share.pct,
            unit: '%',
            observation_year: period ? Number(period) : null,
            source_release: 'BACI HS92 via OEC, 2022',
            retrieved_at: retrievedAt,
            source_url: trade.sourceUrl || '',
            status: share.pct == null ? 'gap' : 'reported',
            label: share.name,
            partner_iso3: iso || undefined,
          }),
        )
      }
    }

    const facts = [
      ...(country.economy ?? []),
      ...(country.energy?.facts ?? []),
      ...(country.socioeconomics?.facts ?? []),
      ...(country.agriculture?.facts ?? []),
      ...(country.logistics?.facts ?? []),
      ...(country.currency?.facts ?? []),
    ]
    const seriesIds = new Set(seriesLists.map((s) => s.id))
    for (const fact of facts) {
      const mapped = seriesIdForLabel(fact.label)
      if (mapped && seriesIds.has(mapped) && mapped !== 'inflation') continue
      const parts = String(fact.value || '')
        .split(/\s*→\s*/)
        .map((p) => p.trim())
        .filter(Boolean)
      const stripped = parts.map((p) => {
        let s = p
        if (fact.unit) s = s.split(fact.unit).join('')
        return s.replace(/балл[а-яё]*/gi, '').replace(/кг\/га/gi, '')
      })
      if (!parts.length || !stripped.every(isCleanNumeric)) continue
      const values = parts.map(parseNumericToken)
      if (values.some((v) => v == null)) continue
      const years = assignYears(yearWindow(fact.asOf || fact.year), values.length)
      if (!years) continue
      if (mapped === 'inflation') {
        const extra = years
          .map((year, i) => ({ year, value: values[i] }))
          .filter((p) => !records.some(
            (r) =>
              r.territory === territory &&
              r.indicator === 'inflation' &&
              r.period === String(p.year) &&
              r.version === versionForUrl(fact.sourceUrl),
          ))
        if (!extra.length) continue
        const version = versionForUrl(fact.sourceUrl)
        for (const point of extra) {
          push(
            record({
              territory,
              indicator: 'inflation',
              direction: 'none',
              period: point.year,
              version,
              value: point.value,
              unit: SERIES_UNIT.inflation,
              observation_year: point.year,
              source_release: releaseForVersion(version, fact.note),
              retrieved_at: retrievedAt,
              source_url: fact.sourceUrl || '',
              status: 'reported',
              label: fact.label,
            }),
          )
        }
        continue
      }
      const code = indicatorCode(fact.sourceUrl)
      const indicator = code ? `wdi:${code}` : `fact:${fact.label}`
      const version = versionForUrl(fact.sourceUrl)
      const unit = unitOfSample(parts[0], fact)
      const direction = directionForCode(code)
      for (let i = 0; i < years.length; i += 1) {
        push(
          record({
            territory,
            indicator,
            direction,
            period: years[i],
            version,
            value: values[i],
            unit,
            observation_year: years[i],
            source_release: releaseForVersion(version, fact.note),
            retrieved_at: retrievedAt,
            source_url: fact.sourceUrl || '',
            status: 'reported',
            label: fact.label,
          }),
        )
      }
    }
  }

  records.sort((a, b) => keyOf(a).localeCompare(keyOf(b)))
  journal.sort((a, b) =>
    [a.territory, a.indicator, a.period].join('|').localeCompare(
      [b.territory, b.indicator, b.period].join('|'),
    ),
  )
  for (const country of countries) {
    const milexSeries = (country.socioeconomics?.series ?? []).find((s) => s.id === 'milex')
    for (const row of country.defenseBudget ?? []) {
      if (row.exactUsd == null) continue
      const year = row.observationYear ?? row.year
      const point = (milexSeries?.points ?? []).find((p) => p.year === year)
      if (!point) continue
      if (Math.abs(point.value - row.exactUsd) > 1) {
        buildErrors.push(
          `${country.iso3} milex ${year}: ряд ${point.value} и exactUsd ${row.exactUsd} не одна запись`,
        )
      }
    }
  }

  return { records, journal, retrievedAt, buildErrors }
}

export function findErrors(records, journal) {
  const errors = []
  const seen = new Map()
  for (const row of records) {
    const key = keyOf(row)
    if (seen.has(key)) {
      errors.push(`дубль ключа ${key}`)
    }
    seen.set(key, row)
    if (!row.territory || !row.indicator || !row.direction || !row.period || !row.version) {
      errors.push(`пустая часть ключа ${key}`)
    }
    if (!row.retrieved_at || !/^\d{4}-\d{2}-\d{2}$/.test(row.retrieved_at)) {
      errors.push(`retrieved_at ${key}`)
    }
    if (!row.source_release) errors.push(`нет source_release ${key}`)
    if (!['reported', 'estimate', 'gap'].includes(row.status)) {
      errors.push(`статус ${key}`)
    }
    const code = row.indicator.startsWith('wdi:') ? row.indicator.slice(4) : null
    if (code && CODE_UNIT[code] && row.unit !== CODE_UNIT[code]) {
      errors.push(`неверная единица ${key}: ${row.unit} ≠ ${CODE_UNIT[code]}`)
    }
    if (SERIES_UNIT[row.indicator] && row.unit !== SERIES_UNIT[row.indicator]) {
      errors.push(`неверная единица ${key}: ${row.unit} ≠ ${SERIES_UNIT[row.indicator]}`)
    }
    if (row.indicator === 'fxUsd' && !/^[A-Z]{3}\/USD$/.test(row.unit)) {
      errors.push(`неверная единица ${key}: ${row.unit}`)
    }
    if (row.indicator === 'fxEur' && !/^[A-Z]{3}\/EUR$/.test(row.unit)) {
      errors.push(`неверная единица ${key}: ${row.unit}`)
    }
    if (row.indicator.startsWith('trade.partner.') && row.unit !== '%') {
      errors.push(`неверная единица ${key}`)
    }
    if (row.indicator.startsWith('commodity.') && row.unit !== '%') {
      errors.push(`неверная единица ${key}`)
    }
  }

  const slices = new Map()
  for (const row of records) {
    if (!row.indicator.startsWith('trade.partner.')) continue
    if (row.status === 'gap') continue
    const slice = `${row.territory}|${row.direction}|${row.version}`
    const bag = slices.get(slice) ?? []
    bag.push(row)
    slices.set(slice, bag)
  }
  for (const [slice, rows] of slices) {
    const years = new Set(rows.map((r) => r.observation_year))
    if (years.size !== 1 || rows.some((r) => r.observation_year == null)) {
      errors.push(`смесь периодов в рейтинге ${slice}: ${[...years].join(',')}`)
    }
    const partners = new Set()
    for (const row of rows) {
      const who = row.partner_iso3 || row.indicator
      if (partners.has(who)) errors.push(`дубль страны ${who} в ${slice}`)
      partners.add(who)
    }
  }

  const byConflict = new Map()
  for (const row of records) {
    const id = [row.territory, row.indicator, row.direction, row.period].join('|')
    const bag = byConflict.get(id) ?? []
    bag.push(row)
    byConflict.set(id, bag)
  }
  for (const [id, rows] of byConflict) {
    const versions = new Set(rows.map((r) => r.version))
    const values = new Set(rows.map((r) => r.value))
    if (versions.size < 2 || values.size < 2) continue
    const hit = journal.find(
      (j) =>
        `${j.territory}|${j.indicator}|${j.direction}|${j.period}` === id,
    )
    if (!hit) errors.push(`конфликт без журнала ${id}`)
  }
  for (const entry of journal) {
    if (entry.previous?.value == null || entry.next?.value == null || !entry.basis) {
      errors.push(`журнал без прежнего, нового или основания ${entry.territory} ${entry.period}`)
    }
    const id = `${entry.territory}|${entry.indicator}|${entry.direction}|${entry.period}`
    const rows = byConflict.get(id) ?? []
    const versions = new Set(rows.map((r) => r.version))
    if (!versions.has(entry.previous.version) || !versions.has(entry.next.version)) {
      errors.push(`журнал не совпал с записями ${id}`)
    }
  }

  const territories = new Set()
  for (const row of records) {
    if (territories.has(row.territory)) continue
    territories.add(row.territory)
  }
  return errors
}

export function commodityCodes() {
  return COMMODITY
}

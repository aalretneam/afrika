#!/usr/bin/env node
/**
 * Refresh numeric open-data fields in src/data/countries.json from World Bank WDI.
 *
 * Updates ONLY:
 *   - defenseBudget[] rows whose sourceUrl points at MS.MIL.XPND.CD
 *   - energy.facts[] rows whose sourceUrl / WDI labels match
 *       EG.ELC.ACCS.ZS | MS.MIL.XPND.CD | NY.GDP.PETR.RT.ZS
 *
 * Does NOT touch qualitative narratives (summary, interestingFacts, suppliers,
 * trade, cooperation, marketNeeds/Channels, decisionMakers, energy prose fields…).
 *
 * Usage:
 *   npm run refresh:dry
 *   npm run refresh:apply
 *   node scripts/refresh-open-data.mjs --dry
 *   node scripts/refresh-open-data.mjs --apply
 *   node scripts/refresh-open-data.mjs --dry --offline   # use scripts/wb_refresh_cache.json
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = join(__dirname, '..')
const countriesPath = join(root, 'src/data/countries.json')
const cachePath = join(root, 'scripts/wb_refresh_cache.json')
const logDir = join(root, 'scripts/logs')

const INDICATORS = {
  'MS.MIL.XPND.CD': {
    url: 'https://data.worldbank.org/indicator/MS.MIL.XPND.CD',
    kind: 'usd',
  },
  'EG.ELC.ACCS.ZS': {
    url: 'https://data.worldbank.org/indicator/EG.ELC.ACCS.ZS',
    kind: 'pct',
  },
  'NY.GDP.PETR.RT.ZS': {
    url: 'https://data.worldbank.org/indicator/NY.GDP.PETR.RT.ZS',
    kind: 'pct',
  },
}

const FACT_MATCHERS = [
  {
    code: 'EG.ELC.ACCS.ZS',
    labels: ['Доступ к электроэнергии'],
    urlPart: 'EG.ELC.ACCS.ZS',
  },
  {
    code: 'MS.MIL.XPND.CD',
    labels: ['Военные расходы (SIPRI/WDI)', 'Военные расходы'],
    urlPart: 'MS.MIL.XPND.CD',
  },
  {
    code: 'NY.GDP.PETR.RT.ZS',
    labels: ['Нефтяная рента / ВВП', 'Нефтяная рента'],
    urlPart: 'NY.GDP.PETR.RT.ZS',
  },
]

const DATE_RANGE = '2019:2025'
const FETCH_TIMEOUT_MS = 120_000
/**
 * ISO3 codes absent from World Bank country list (still in our map).
 * They are NOT a data hole: curated manual / non-WDI facts live on the card
 * and are reported separately in coverage.documentedNonWb (see ESH_MANUAL).
 */
const WB_SKIP = new Set(['ESH'])

/**
 * Documented non-WDI refresh contract for territories World Bank omits.
 * Refresh never overwrites these from WDI; dry/apply logs them as covered
 * via open alternatives (UN / UNHCR / WSRW / OCP / EC), with sovereignty caveats.
 */
const ESH_MANUAL = {
  iso3: 'ESH',
  reason: 'Western Sahara (ESH) is not in the World Bank country list',
  proxies: [
    {
      label: 'Фосфатный экспорт Бу-Краа',
      series: 'WSRW P for Plunder vessel tracking',
      url: 'https://wsrw.org/en/news/these-are-the-clients-of-moroccos-phosphate-plunder',
    },
    {
      label: 'Рыболовство / преференции',
      series: 'EC SWD(2024) 57',
      url: 'https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=SWD:2024:57:FIN',
    },
    {
      label: 'Электрификация mining-анклава',
      series: 'Foum el Oued ~50 MW (OCP/WSRW) — not EG.ELC.ACCS.ZS',
      url: 'https://wsrw.org/',
    },
    {
      label: 'Военный / статусный контекст',
      series: 'MINURSO + S/RES/2756 (no SIPRI milex ISO ESH)',
      url: 'https://press.un.org/en/2024/sc15882.doc.htm',
    },
    {
      label: 'Гуманитарный контур',
      series: 'UNHCR Algeria ARR (Tindouf)',
      url: 'https://www.unhcr.org/',
    },
  ],
  caveat:
    'Disputed NSGT sovereignty: figures are operational/resource risk inputs, not recognition of statehood. Do not proxy MAR WDI onto ESH.',
}

function parseArgs(argv) {
  const dry = argv.includes('--dry')
  const apply = argv.includes('--apply')
  const offline = argv.includes('--offline')
  if (dry === apply) {
    console.error('Specify exactly one of --dry or --apply')
    process.exit(2)
  }
  return { dry, apply, offline }
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms))
}

async function fetchJson(url, attempt = 1) {
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS)
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      headers: { Accept: 'application/json' },
    })
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`)
    return await res.json()
  } catch (err) {
    if (attempt >= 4) throw err
    const wait = 2000 * attempt
    console.warn(`retry ${attempt} after ${wait}ms: ${err.message || err}`)
    await sleep(wait)
    return fetchJson(url, attempt + 1)
  } finally {
    clearTimeout(t)
  }
}

/**
 * @returns {Promise<{
 *   byYear: Record<string, Record<string, Record<string, number>>>,
 *   latest: Record<string, Record<string, {year:number,value:number}>>
 * }>}
 */
async function fetchWbSeries(iso3List) {
  /** @type {Record<string, Record<string, Record<string, number>>>} */
  const byYear = Object.fromEntries(
    iso3List.map((iso) => [
      iso,
      Object.fromEntries(Object.keys(INDICATORS).map((c) => [c, {}])),
    ]),
  )
  /** @type {Record<string, Record<string, {year:number,value:number}>>} */
  const latest = Object.fromEntries(iso3List.map((iso) => [iso, {}]))
  const queryIsos = iso3List.filter((iso) => !WB_SKIP.has(iso))
  for (const iso of iso3List.filter((i) => WB_SKIP.has(i))) {
    console.log(`skip WB fetch for ${iso} (not in World Bank country list)`)
  }

  // Chunk to keep URLs short and isolate any future invalid codes.
  const chunkSize = 20
  const chunks = []
  for (let i = 0; i < queryIsos.length; i += chunkSize) {
    chunks.push(queryIsos.slice(i, i + chunkSize))
  }

  for (const code of Object.keys(INDICATORS)) {
    console.log(`fetch ${code} (${chunks.length} chunks)…`)
    for (let ci = 0; ci < chunks.length; ci++) {
      const countriesParam = chunks[ci].join(';')
      const url =
        `https://api.worldbank.org/v2/country/${countriesParam}/indicator/${code}` +
        `?format=json&date=${DATE_RANGE}&per_page=20000`
      const json = await fetchJson(url)
      if (json?.message) {
        throw new Error(
          `WB API error on chunk ${ci + 1}/${chunks.length} ${code}: ${JSON.stringify(json.message)}`,
        )
      }
      const rows = Array.isArray(json?.[1]) ? json[1] : []
      for (const row of rows) {
        const iso = row.countryiso3code
        if (!iso || !byYear[iso]) continue
        if (row.value == null || row.value === '') continue
        const year = Number(row.date)
        if (!Number.isFinite(year)) continue
        const value = Number(row.value)
        if (!Number.isFinite(value)) continue
        byYear[iso][code][String(year)] = value
        const cur = latest[iso][code]
        if (!cur || year > cur.year) latest[iso][code] = { year, value }
      }
    }
    const covered = iso3List.filter((iso) => latest[iso][code]).length
    console.log(`  ${code}: ${covered}/${iso3List.length} countries with data`)
  }
  return { byYear, latest }
}

function formatPct(v) {
  return `${v.toFixed(1).replace('.', ',')}%`
}

function formatUsd(v) {
  const m = v / 1e6
  if (m >= 1000) {
    const b = m / 1000
    return `≈$${b.toFixed(1).replace('.', ',')} млрд`
  }
  return `≈$${Math.round(m)} млн`
}

function formatUsdMillionNumber(v) {
  return Math.round(v / 1e6)
}

function nearlyEqualUsdM(a, b) {
  if (a == null || b == null) return false
  return Math.abs(a - b) <= 1
}

function valuesEqual(oldVal, newVal) {
  return String(oldVal ?? '') === String(newVal ?? '')
}

function matchFact(fact, matcher) {
  const url = fact.sourceUrl || ''
  if (url.includes(matcher.urlPart)) return true
  const note = `${fact.note || ''} ${url}`
  if (matcher.labels.includes(fact.label) && /worldbank|WDI|SIPRI\/WDI/i.test(note)) {
    return true
  }
  if (matcher.labels.includes(fact.label) && url.includes('data.worldbank.org')) return true
  return false
}

function qualitativeFingerprint(countries) {
  return countries.map((c) => ({
    iso3: c.iso3,
    summary: c.summary,
    interestingFacts: c.interestingFacts,
    suppliers: c.suppliers,
    products: c.products,
    trade: c.trade,
    cooperationTop5: c.cooperationTop5,
    marketNeeds: c.marketNeeds,
    marketChannels: c.marketChannels,
    decisionMakers: c.decisionMakers,
    agreements: c.agreements,
    energySummary: c.energy?.summary,
    oilProduction: c.energy?.oilProduction,
    gasProduction: c.energy?.gasProduction,
    reserves: c.energy?.reserves,
    exploration: c.energy?.exploration,
    electricity: c.energy?.electricity,
    minerals: c.energy?.minerals,
    infrastructure: c.energy?.infrastructure,
    buyers: c.energy?.buyers,
    energySuppliers: c.energy?.suppliers,
    keyProjects: c.energy?.keyProjects,
    energyDms: c.energy?.decisionMakers,
  }))
}

/**
 * @param {any[]} countries
 * @param {{byYear: any, latest: any}} wb
 */
function planUpdates(countries, wb) {
  /** @type {Array<{iso3:string, path:string, from:any, to:any}>} */
  const diffs = []
  const coverage = {
    countries: countries.length,
    withMilex: 0,
    withElec: 0,
    withOilRent: 0,
    gaps: /** @type {string[]} */ ([]),
    /** Territories without WB series but with curated non-WDI coverage (not a hole). */
    documentedNonWb: /** @type {typeof ESH_MANUAL[]} */ ([]),
  }

  for (const card of countries) {
    const iso = card.iso3
    const latest = wb.latest[iso] || {}
    const years = wb.byYear[iso] || {}
    const skippedWb = WB_SKIP.has(iso)

    if (skippedWb && iso === ESH_MANUAL.iso3) {
      coverage.documentedNonWb.push(ESH_MANUAL)
      // Count as covered for headline milex/elec so ESH is not a refresh "hole".
      coverage.withMilex++
      coverage.withElec++
    } else {
      if (latest['MS.MIL.XPND.CD']) coverage.withMilex++
      else coverage.gaps.push(`${iso}:no-milex`)
      if (latest['EG.ELC.ACCS.ZS']) coverage.withElec++
      else coverage.gaps.push(`${iso}:no-elec`)
    }
    if (latest['NY.GDP.PETR.RT.ZS']) coverage.withOilRent++

    // Never pull WDI into WB_SKIP cards (no MAR→ESH proxy).
    if (skippedWb) continue

    const milexYears = years['MS.MIL.XPND.CD'] || {}
    if (Array.isArray(card.defenseBudget)) {
      for (const row of card.defenseBudget) {
        const url = row.sourceUrl || ''
        if (!url.includes('MS.MIL.XPND.CD')) continue
        const raw = milexYears[String(row.year)]
        if (raw == null) continue
        const nextUsd = formatUsdMillionNumber(raw)
        const nextNote = 'SIPRI via WDI; текущие USD'
        const nextAsOf = String(row.year)
        if (
          nearlyEqualUsdM(row.usdMillion, nextUsd) &&
          valuesEqual(row.asOf, nextAsOf) &&
          (row.note || '').includes('WDI')
        ) {
          continue
        }
        if (!nearlyEqualUsdM(row.usdMillion, nextUsd)) {
          diffs.push({
            iso3: iso,
            path: `defenseBudget[${row.year}].usdMillion`,
            from: row.usdMillion,
            to: nextUsd,
          })
        }
        if (!valuesEqual(row.asOf, nextAsOf)) {
          diffs.push({
            iso3: iso,
            path: `defenseBudget[${row.year}].asOf`,
            from: row.asOf ?? null,
            to: nextAsOf,
          })
        }
        if (!valuesEqual(row.note, nextNote)) {
          diffs.push({
            iso3: iso,
            path: `defenseBudget[${row.year}].note`,
            from: row.note ?? null,
            to: nextNote,
          })
        }
        row.usdMillion = nextUsd
        row.asOf = nextAsOf
        row.note = nextNote
        row.sourceUrl = INDICATORS['MS.MIL.XPND.CD'].url
      }
    }

    const facts = card.energy?.facts
    if (!Array.isArray(facts)) continue

    for (const matcher of FACT_MATCHERS) {
      const cell = latest[matcher.code]
      if (!cell) continue
      const meta = INDICATORS[matcher.code]
      const nextValue =
        meta.kind === 'pct' ? formatPct(cell.value) : formatUsd(cell.value)
      const nextAsOf = String(cell.year)
      const nextYear = String(cell.year)
      const nextNote = 'World Bank WDI'

      for (const fact of facts) {
        if (!matchFact(fact, matcher)) continue
        if (
          valuesEqual(fact.value, nextValue) &&
          valuesEqual(fact.asOf, nextAsOf) &&
          valuesEqual(fact.year, nextYear)
        ) {
          continue
        }
        if (!valuesEqual(fact.value, nextValue)) {
          diffs.push({
            iso3: iso,
            path: `energy.facts[${fact.label}].value`,
            from: fact.value,
            to: nextValue,
          })
        }
        if (!valuesEqual(fact.asOf, nextAsOf)) {
          diffs.push({
            iso3: iso,
            path: `energy.facts[${fact.label}].asOf`,
            from: fact.asOf ?? null,
            to: nextAsOf,
          })
        }
        if (!valuesEqual(fact.year, nextYear)) {
          diffs.push({
            iso3: iso,
            path: `energy.facts[${fact.label}].year`,
            from: fact.year ?? null,
            to: nextYear,
          })
        }
        fact.value = nextValue
        fact.asOf = nextAsOf
        fact.year = nextYear
        fact.note = nextNote
        fact.sourceUrl = meta.url
      }
    }
  }

  return { diffs, coverage }
}

async function main() {
  const { dry, apply, offline } = parseArgs(process.argv.slice(2))
  const countries = JSON.parse(readFileSync(countriesPath, 'utf8'))
  const iso3List = countries.map((c) => c.iso3)
  console.log(`countries.json: ${iso3List.length} profiles`)

  const beforeQual = JSON.stringify(qualitativeFingerprint(countries))

  let wb
  if (offline) {
    console.log(`--offline: reading ${cachePath}`)
    wb = JSON.parse(readFileSync(cachePath, 'utf8'))
  } else {
    wb = await fetchWbSeries(iso3List)
    writeFileSync(cachePath, `${JSON.stringify(wb, null, 2)}\n`)
    console.log(`wrote cache ${cachePath}`)
  }

  const { diffs, coverage } = planUpdates(countries, wb)
  const afterQual = JSON.stringify(qualitativeFingerprint(countries))
  if (beforeQual !== afterQual) {
    console.error('ABORT: qualitative fields changed — refusing to write')
    process.exit(1)
  }

  mkdirSync(logDir, { recursive: true })
  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  const logPath = join(logDir, `refresh-${dry ? 'dry' : 'apply'}-${stamp}.json`)
  const report = {
    mode: dry ? 'dry' : 'apply',
    generatedAt: new Date().toISOString(),
    dateRange: DATE_RANGE,
    indicators: Object.keys(INDICATORS),
    oilNote:
      'Barrel oil production needs an EIA API key; using WDI NY.GDP.PETR.RT.ZS (oil rents % GDP) as the keyless oil-related series.',
    wbSkip: [...WB_SKIP],
    eshManual: ESH_MANUAL,
    coverage,
    diffCount: diffs.length,
    diffs: diffs.slice(0, 500),
  }
  writeFileSync(logPath, `${JSON.stringify(report, null, 2)}\n`)

  console.log('\n=== coverage ===')
  console.log(
    `milex ${coverage.withMilex}/${coverage.countries}, electricity ${coverage.withElec}/${coverage.countries}, oilRents ${coverage.withOilRent}/${coverage.countries}`,
  )
  if (coverage.documentedNonWb.length) {
    console.log(
      `documented non-WDI (${coverage.documentedNonWb.length}): ${coverage.documentedNonWb
        .map((x) => x.iso3)
        .join(', ')} — curated proxies, not gaps`,
    )
  }
  if (coverage.gaps.length) {
    console.log(
      `gaps (${coverage.gaps.length}): ${coverage.gaps.slice(0, 25).join(', ')}${coverage.gaps.length > 25 ? '…' : ''}`,
    )
  }
  console.log(`\n=== diffs: ${diffs.length} ===`)
  for (const d of diffs.slice(0, 40)) {
    console.log(`  ${d.iso3} ${d.path}: ${JSON.stringify(d.from)} → ${JSON.stringify(d.to)}`)
  }
  if (diffs.length > 40) console.log(`  … +${diffs.length - 40} more`)
  console.log(`log: ${logPath}`)

  if (dry) {
    console.log('\nDRY RUN — countries.json not written')
    return
  }

  if (diffs.length === 0) {
    console.log('\nAPPLY — no numeric changes; countries.json left untouched')
    return
  }

  writeFileSync(countriesPath, `${JSON.stringify(countries, null, 2)}\n`)
  console.log(`\nAPPLY — wrote ${countriesPath} (${diffs.length} field updates)`)
  console.log('Reminder: run `npm run sync-data` (or build) to refresh public/data dumps.')
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})

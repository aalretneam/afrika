#!/usr/bin/env node
/**
 * Реестр прав: три канала на ряд, SIPRI не допущен, BACI — Etalab 2.0,
 * у Comtrade выдержка и перераспространение разведены, выпуск без
 * классификации не продаётся.
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { releaseForSale, seriesAllowed } from '../src/lib/rightsModel.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const registry = JSON.parse(readFileSync(join(root, 'src/data/rights-registry.json'), 'utf8'))
const errors = []

function fail(message) {
  errors.push(message)
}

const channels = ['pdf', 'table', 'api']
if (JSON.stringify(registry.channels) !== JSON.stringify(channels)) {
  fail('каналы реестра должны быть pdf, table, api')
}

const ids = (registry.series ?? []).map((series) => series.id)
if (new Set(ids).size !== ids.length) fail('дубль series.id')

for (const series of registry.series ?? []) {
  const rows = (registry.rows ?? []).filter((row) => row.seriesId === series.id)
  const got = rows.map((row) => row.channel).sort()
  if (JSON.stringify(got) !== JSON.stringify([...channels].sort())) {
    fail(`${series.id}: нужны отдельные строки pdf, table и api, сейчас ${got.join(',') || 'нет'}`)
  }
  for (const row of rows) {
    if (row.decision !== 'allowed' && row.decision !== 'not_allowed') {
      fail(`${series.id}/${row.channel}: решение не классифицировано (${row.decision})`)
    }
    if (!row.use) fail(`${series.id}/${row.channel}: нет вида использования`)
  }
}

const sipri = (registry.series ?? []).find((series) => series.id === 'SIPRI-MILEX')
if (!sipri) fail('нет ряда SIPRI-MILEX')
else {
  if (sipri.commercialUse !== 'not_established') {
    fail('у SIPRI коммерческое использование должно остаться не установленным')
  }
  if (!/письменн/i.test(sipri.basis)) {
    fail('у SIPRI в основании нет письменного разрешения')
  }
  for (const channel of channels) {
    if (seriesAllowed(registry, 'SIPRI-MILEX', channel)) {
      fail(`SIPRI допущен в ${channel}`)
    }
  }
}

const baci = (registry.series ?? []).find((series) => series.id === 'BACI-V202601')
if (!baci) fail('нет BACI-V202601')
else if (!/Etalab Open Licence 2\.0/.test(baci.license)) {
  fail(`BACI V202601 должна быть указана как Etalab 2.0, сейчас: ${baci.license}`)
} else {
  for (const channel of channels) {
    if (!seriesAllowed(registry, 'BACI-V202601', channel)) {
      fail(`BACI не допущена в ${channel} при Etalab 2.0`)
    }
  }
}

const comtrade = (registry.rows ?? []).filter((row) => row.seriesId === 'UN-COMTRADE')
const pdf = comtrade.find((row) => row.channel === 'pdf')
const table = comtrade.find((row) => row.channel === 'table')
const api = comtrade.find((row) => row.channel === 'api')
if (!pdf || pdf.use !== 'extract' || pdf.decision !== 'allowed') {
  fail('UN Comtrade: PDF должен быть выдержкой и быть допущен')
}
if (!table || table.use !== 'redistribution' || table.decision === 'allowed') {
  fail('UN Comtrade: таблица должна быть перераспространением базы и не быть допущена')
}
if (!api || api.use !== 'redistribution' || api.decision === 'allowed') {
  fail('UN Comtrade: API должен быть перераспространением базы и не быть допущен')
}
if (pdf && table && pdf.decision === table.decision && pdf.use === table.use) {
  fail('UN Comtrade: выдержка и перераспространение не разведены')
}

const supplierBlocked = ['WDI-IMF', 'WDI-FAO', 'WDI-ILO']
for (const id of supplierBlocked) {
  const series = (registry.series ?? []).find((item) => item.id === id)
  if (!series) {
    fail(`нет ряда поставщика ${id}`)
    continue
  }
  if (series.commercialUse !== 'not_established') {
    fail(`${id}: коммерческое использование поставщика должно быть не установлено`)
  }
  if (seriesAllowed(registry, id, 'pdf')) fail(`${id} допущен в PDF`)
}

const unclassified = releaseForSale(registry, {
  channel: 'pdf',
  seriesIds: ['BACI-V202601', 'NO-SUCH-SERIES'],
})
if (unclassified.forSale) fail('выпуск с неклассифицированным рядом выставлен на продажу')
if (!unclassified.blockers.some((item) => item.reason === 'unclassified')) {
  fail('неклассифицированный ряд не остановил продажу')
}

const sipriRelease = releaseForSale(registry, {
  channel: 'pdf',
  seriesIds: ['SIPRI-MILEX'],
})
if (sipriRelease.forSale) fail('выпуск с SIPRI выставлен на продажу')

const clean = releaseForSale(registry, {
  channel: 'pdf',
  seriesIds: ['BACI-V202601', 'WDI-NATIONAL-ACCOUNTS', 'UN-COMTRADE', 'LOI-FINANCES-RDC'],
})
if (!clean.forSale) {
  fail(`допущенный набор не проходит в PDF: ${JSON.stringify(clean.blockers)}`)
}

const empty = releaseForSale(registry, { channel: 'pdf', seriesIds: [] })
if (empty.forSale) fail('пустой выпуск выставлен на продажу')

for (const release of registry.releases ?? []) {
  const status = releaseForSale(registry, release)
  if (Boolean(release.offeredForSale) !== status.forSale) {
    fail(
      `выпуск ${release.id}: offeredForSale=${release.offeredForSale}, расчёт=${status.forSale}`,
    )
  }
}

if (errors.length) {
  console.error(`check-rights: ${errors.length}`)
  for (const error of errors) console.error(`- ${error}`)
  process.exit(1)
}
console.log(
  `check-rights: ok, ${registry.series.length} рядов, ${registry.rows.length} строк, выпусков ${registry.releases.length}`,
)

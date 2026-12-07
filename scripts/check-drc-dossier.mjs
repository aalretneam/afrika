#!/usr/bin/env node
/**
 * Досье ДРК: только COD, только допущенные в PDF ряды, без выдуманных чисел.
 * Кассовое исполнение и месяцы импорта не печатаются. В тексте нет подсказки
 * «наведите или кликните» и нет ряда, который реестр в PDF не пускает.
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildDossierModel, fmtNum } from '../src/lib/drcDossier.mjs'
import { releaseForSale } from '../src/lib/rightsModel.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const registry = JSON.parse(readFileSync(join(root, 'src/data/rights-registry.json'), 'utf8'))
const observations = JSON.parse(readFileSync(join(root, 'src/data/observations.json'), 'utf8'))
const growthFile = JSON.parse(readFileSync(join(root, 'src/data/drc-wdi-real-growth.json'), 'utf8'))
const loi = JSON.parse(readFileSync(join(root, 'src/data/drc-loi-finances-2025.json'), 'utf8'))
const component = readFileSync(join(root, 'src/components/DrcDossier.tsx'), 'utf8')
const errors = []
const fail = (message) => errors.push(message)

const input = { observations, growthFile, loi, registry }
const dossier = buildDossierModel({ iso: 'COD', ...input })
const other = buildDossierModel({ iso: 'AGO', ...input })
if (other) fail('досье собралось не для ДРК')
if (!dossier) fail('досье ДРК не собралось')

if (dossier) {
  const release = registry.releases.find((item) => item.id === 'drc-dossier-2026-12')
  if (!release) fail('в реестре нет выпуска drc-dossier-2026-12')
  else {
    const status = releaseForSale(registry, release)
    if (!status.forSale || !release.offeredForSale) {
      fail(`выпуск не допущен: ${JSON.stringify(status.blockers)}`)
    }
    const used = [...dossier.usedSeries].sort()
    const listed = [...release.seriesIds].sort()
    if (JSON.stringify(used) !== JSON.stringify(listed)) {
      fail(`ряды досье ${used.join(',')} не совпали с выпуском ${listed.join(',')}`)
    }
  }
  if (!dossier.forSale) fail('модель не считает выпуск продаваемым')
  if (dossier.metrics.budgetExecution !== null) fail('кассовое исполнение напечатано')
  if (dossier.metrics.reservesMonths !== null) fail('месяцы импорта напечатаны')
  if (!dossier.metrics.exportConcentration) fail('нет концентрации экспорта')
  if (!dossier.metrics.realGrowthBesideRate?.gap2024) fail('нет реального роста рядом с курсом')
  if (dossier.conclusions.length !== 3) fail(`выводов ${dossier.conclusions.length}, нужно 3`)
  if (!dossier.sample || dossier.sample.pages.length !== 2) fail('образец не из двух страниц')

  const conc = dossier.metrics.exportConcentration
  const expectedSum = conc.parts.reduce((acc, part) => acc + part.pct, 0)
  if (Math.abs(conc.sum - expectedSum) > 1e-9) fail('сумма долей не сходится')
  const lower = conc.parts.reduce((acc, part) => acc + (part.pct / 100) ** 2, 0)
  if (Math.abs(conc.lower - lower) > 1e-9) fail('нижняя граница индекса не сходится')
  if (!(conc.upper > conc.lower)) fail('верхняя граница не выше нижней')
  if (conc.parts.some((part) => part.indicator.includes('MS.MIL') || part.indicator.includes('PA.NUS'))) {
    fail('концентрация взята не из товарных долей')
  }

  const gap = dossier.metrics.realGrowthBesideRate.gap2024
  const wdi2024 = growthFile.api[1].find((row) => row.date === '2024').value
  const law2024 = loi.table.realGrowthPct[loi.table.columns.findIndex((column) => column.year === 2024 && column.status === 'actualise')]
  if (Math.abs(gap.wdi - wdi2024) > 1e-12) fail('рост WDI в досье не равен ответу API')
  if (gap.lawGrowth !== law2024) fail('рост закона в досье не равен цитате')
  if (Math.abs(gap.gap - (wdi2024 - law2024)) > 1e-9) fail('разность роста посчитана не из этих двух чисел')

  const blockSum =
    loi.expenditure.currentBillionFc +
    loi.expenditure.investmentBillionFc +
    loi.expenditure.exceptionalBillionFc
  if (Math.abs(dossier.statute.blockSum - blockSum) > 1e-6) fail('сумма блоков бюджета не сходится')
  if (Math.abs(dossier.statute.increase - ((loi.totals.law2025BillionFc - loi.totals.voted2024BillionFc) / loi.totals.voted2024BillionFc) * 100) > 1e-6) {
    fail('прирост закона не сходится')
  }

  const sampleText = dossier.sample.pages.flatMap((page) => [page.heading, ...page.paragraphs]).join('\n')
  const text = [sampleText, ...dossier.conclusions].join('\n')
  const forbidden = ['1647', '2693', '1 647', '2 693', 'Наведите', 'кликните', '26,60', '26.60']
  for (const token of forbidden) {
    if (text.includes(token) || component.includes(token)) fail(`в досье попало запрещённое «${token}»`)
  }
  const gapText = fmtNum(wdi2024 - law2024, 3)
  if (!sampleText.includes(gapText)) fail(`образец не показывает разность ${gapText}`)
  if (!sampleText.includes('5,4') || !sampleText.includes('6,1025294442863')) {
    fail('образец не показывает обе величины расхождения')
  }
  if (!sampleText.includes('О чём этот выпуск') || !sampleText.includes('Что в полном выпуске')) {
    fail('образец не объясняет тему выпуска и состав полного текста')
  }
  const sampleJargon = ['NY.GDP', 'PA.NUS', 'lastupdated', 'кадраж', 'decimal', 'CC BY', 'лист ']
  for (const token of sampleJargon) {
    if (sampleText.includes(token)) fail(`в образце остался жаргон «${token}»`)
  }
  if (component.includes('chartInteractHint') || component.includes('Наведите')) {
    fail('в компоненте досье есть подсказка наведения')
  }
}

if (errors.length) {
  console.error(`check-drc-dossier: ${errors.length}`)
  for (const error of errors) console.error(`- ${error}`)
  process.exit(1)
}
console.log('check-drc-dossier: ok, COD, 3 вывода, образец 2 страницы, касса и месяцы импорта пустые')

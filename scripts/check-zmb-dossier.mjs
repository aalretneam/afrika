#!/usr/bin/env node
/**
 * Досье Замбии: только ZMB, только допущенные в PDF ряды, без выдуманных чисел.
 * Курс, касса, месяцы импорта, военные расходы и долларовый товарный итог не печатаются.
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildDossierModel, fmtExact, fmtNum } from '../src/lib/drcDossier.mjs'
import { buildZambiaDossier } from '../src/lib/zmbDossier.mjs'
import { releaseForSale } from '../src/lib/rightsModel.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const registry = JSON.parse(readFileSync(join(root, 'src/data/rights-registry.json'), 'utf8'))
const observations = JSON.parse(readFileSync(join(root, 'src/data/observations.json'), 'utf8'))
const growthFile = JSON.parse(readFileSync(join(root, 'src/data/zmb-wdi-real-growth.json'), 'utf8'))
const loi = JSON.parse(readFileSync(join(root, 'src/data/drc-loi-finances-2025.json'), 'utf8'))
const component = readFileSync(join(root, 'src/components/ZmbDossier.tsx'), 'utf8')
const errors = []
const fail = (message) => errors.push(message)

if (buildZambiaDossier({ iso: 'COD', observations, growthFile, registry })) {
  fail('досье Замбии собралось для ДРК')
}
if (buildDossierModel({ iso: 'ZMB', observations, growthFile, loi, registry })) {
  fail('досье ДРК собралось для Замбии')
}

const dossier = buildZambiaDossier({ iso: 'ZMB', observations, growthFile, registry })
if (!dossier) fail('досье Замбии не собралось')

if (dossier) {
  const release = registry.releases.find((item) => item.id === 'zmb-dossier-2026-12')
  if (!release) fail('в реестре нет выпуска zmb-dossier-2026-12')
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
    if (release.seriesIds.includes('LOI-FINANCES-RDC') || release.seriesIds.includes('WDI-IMF') || release.seriesIds.includes('SIPRI-MILEX')) {
      fail('в выпуск Замбии попал ряд без допуска или чужой закон')
    }
  }
  if (!dossier.forSale) fail('модель не считает выпуск продаваемым')
  if (dossier.metrics.budgetExecution !== null) fail('кассовое исполнение напечатано')
  if (dossier.metrics.reservesMonths !== null) fail('месяцы импорта напечатаны')
  if (dossier.metrics.fx !== null) fail('курс напечатан')
  if (dossier.metrics.milex !== null) fail('военные расходы напечатаны')
  if (dossier.metrics.merchandiseUsd !== null) fail('долларовый товарный итог напечатан')
  if (!dossier.metrics.exportConcentration) fail('нет концентрации экспорта')
  if (dossier.conclusions.length !== 3) fail(`выводов ${dossier.conclusions.length}, нужно 3`)
  if (!dossier.sample || dossier.sample.pages.length !== 1) fail('вступление не собралось')
  if (!dossier.metalsImportMissing) fail('доля руд в импорте напечатана, хотя записи нет')

  const conc = dossier.metrics.exportConcentration
  const expectedSum = conc.parts.reduce((acc, part) => acc + part.pct, 0)
  if (Math.abs(conc.sum - expectedSum) > 1e-9) fail('сумма долей не сходится')
  const lower = conc.parts.reduce((acc, part) => acc + (part.pct / 100) ** 2, 0)
  if (Math.abs(conc.lower - lower) > 1e-9) fail('нижняя граница индекса не сходится')
  if (!(conc.upper > conc.lower)) fail('верхняя граница не выше нижней')

  const api2024 = growthFile.api[1].find((row) => row.date === '2024').value
  const shown = dossier.growth.points.find((point) => point.year === 2024)
  if (!shown || Math.abs(shown.value - api2024) > 1e-12) fail('рост 2024 не равен ответу API')

  const gdp2024 = observations.find(
    (row) => row.territory === 'ZMB' && row.indicator === 'gdpUsd' && row.observation_year === 2024,
  ).value
  const account2024 = dossier.accounts.rows.find((row) => row.year === 2024)
  if (account2024.gdp !== gdp2024) fail('ВВП 2024 не равен записи наблюдения')
  const exp = observations.find(
    (row) =>
      row.territory === 'ZMB' &&
      row.indicator === 'wdi:NE.EXP.GNFS.CD' &&
      row.observation_year === 2024,
  ).value
  const imp = observations.find(
    (row) =>
      row.territory === 'ZMB' &&
      row.indicator === 'wdi:NE.IMP.GNFS.CD' &&
      row.observation_year === 2024,
  ).value
  if (account2024.exp !== exp || account2024.imp !== imp) fail('торговля 2024 не равна записи')
  if (Math.abs(account2024.balance - (exp - imp)) > 1e-6) fail('сальдо не сходится')
  const gdp2023 = observations.find(
    (row) => row.territory === 'ZMB' && row.indicator === 'gdpUsd' && row.observation_year === 2023,
  ).value
  const yoy = ((gdp2024 - gdp2023) / gdp2023) * 100
  if (Math.abs(account2024.gdpYoy - yoy) > 1e-9) fail('изменение долларового ВВП не сходится')
  if (!(yoy < 0)) fail('ВВП 2024 в долларах не ниже 2023, а текст говорит о снижении')

  const sampleText = dossier.sample.pages.flatMap((page) => [page.heading, ...page.paragraphs]).join('\n')
  const text = [sampleText, ...dossier.conclusions, component].join('\n')
  if (!sampleText.includes('Замбии')) fail('вступление не называет Замбию')
  if (!sampleText.includes(dossier.exportPartners.rows[0].name)) {
    fail('вступление не называет крупнейшего покупателя')
  }
  if (!sampleText.includes(fmtExact(gdp2024))) {
    fail('вступление не показывает точный ВВП')
  }
  if (sampleText.includes(fmtExact(api2024))) {
    fail('шапка повторяет точный рост')
  }
  if (!sampleText.includes(fmtNum(api2024, 1))) {
    fail('в шапке нет роста, округлённого до одного знака')
  }
  if (!component.includes('Источник:')) fail('в тексте нет строки источника')
  const banned = [
    'образец',
    'платн',
    'реестр',
    'допущен',
    'запись наблюдения',
    'не переиздание',
    'выдержка',
    'Выпуск можно предлагать',
    'Английский перевод',
    'Одна справка по Замбии',
    'Это платная справка',
    'WDI, выпуск',
    'направление экспорт',
    'lastupdated',
    'нет в записи',
    'NY.GDP',
    'PA.NUS',
  ]
  const lowered = text.toLowerCase()
  for (const token of banned) {
    if (lowered.includes(token.toLowerCase())) fail(`в тексте досье «${token}»`)
  }
  if (component.includes('chartInteractHint') || component.includes('Наведите')) {
    fail('в компоненте досье есть подсказка наведения')
  }

  const blocked = observations.filter(
    (row) =>
      row.territory === 'ZMB' &&
      ['fxUsd', 'fxEur', 'milex', 'inflation', 'wdi:FI.RES.TOTL.CD', 'wdi:FI.RES.TOTL.MO', 'wdi:MS.MIL.XPND.CD', 'wdi:TX.VAL.MRCH.CD.WT'].includes(
        row.indicator,
      ) &&
      row.value != null,
  )
  for (const row of blocked) {
    const exact = fmtExact(row.value)
    const plain = String(row.value)
    if (text.includes(exact) || text.includes(plain)) {
      fail(`в досье попало значение недопущенного ряда ${row.indicator} ${plain}`)
    }
  }
  if (!text.includes(fmtNum(api2024, 1)) && !sampleText.includes(fmtNum(shown.oneDecimal, 1))) {
    fail('нет реального роста, округлённого до одного знака')
  }
}

if (errors.length) {
  console.error(`check-zmb-dossier: ${errors.length}`)
  for (const error of errors) console.error(`- ${error}`)
  process.exit(1)
}
console.log('check-zmb-dossier: ok, ZMB, 3 вывода, вступление без служебных пометок, курс, касса, резервы и военные расходы пустые')

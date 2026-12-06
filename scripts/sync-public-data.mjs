#!/usr/bin/env node
/**
 * Copies app data dumps into public/data for stable Vite URLs:
 *   /data/countries.json
 *   /data/changelog.json
 *   /data/meta.json
 */
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const srcDir = join(root, 'src', 'data')
const outDir = join(root, 'public', 'data')

mkdirSync(outDir, { recursive: true })

copyFileSync(join(srcDir, 'countries.json'), join(outDir, 'countries.json'))
copyFileSync(join(srcDir, 'changelog.json'), join(outDir, 'changelog.json'))
copyFileSync(join(srcDir, 'observations.json'), join(outDir, 'observations.json'))
copyFileSync(join(srcDir, 'observation-journal.json'), join(outDir, 'observation-journal.json'))
copyFileSync(join(srcDir, 'trade-partners-2022.json'), join(outDir, 'trade-partners-2022.json'))

const countries = JSON.parse(readFileSync(join(srcDir, 'countries.json'), 'utf8'))
const changelog = JSON.parse(readFileSync(join(srcDir, 'changelog.json'), 'utf8'))
const sources = JSON.parse(readFileSync(join(srcDir, 'sources.json'), 'utf8'))

const lastUpdated =
  (typeof changelog.updated === 'string' && changelog.updated) ||
  (typeof sources.updated === 'string' && sources.updated) ||
  new Date().toISOString().slice(0, 10)

const meta = {
  version: '0.12.0',
  stage: 12,
  lastUpdated,
  countryCount: Array.isArray(countries) ? countries.length : 0,
  changelogEventCount: Array.isArray(changelog.events) ? changelog.events.length : 0,
  baseUrl: 'https://arm.gorelikov.ae',
  endpoints: [
    {
      path: '/data/countries.json',
      description: {
        ru: 'Полный dump 55 профилей стран (CountryProfile).',
        en: 'Full dump of 55 country profiles (CountryProfile).',
      },
    },
    {
      path: '/data/changelog.json',
      description: {
        ru: 'Курируемая лента обновлений (energy / vts / risk).',
        en: 'Curated updates feed (energy / vts / risk).',
      },
    },
    {
      path: '/data/observations.json',
      description: {
        ru: 'Запись каждого числа: территория, показатель, направление, период, версия, единица, источник.',
        en: 'One record per figure: territory, indicator, direction, period, version, unit, source.',
      },
    },
    {
      path: '/data/trade-partners-2022.json',
      description: {
        ru: 'Архив долей топ-партнёров BACI HS92, 2022. Основной срез карточек — 2024.',
        en: 'Archive of BACI HS92 top-partner shares, 2022. The card slice is 2024.',
      },
    },
    {
      path: '/data/observation-journal.json',
      description: {
        ru: 'Журнал конфликта источников: прежнее значение, новое, основание.',
        en: 'Source-conflict journal: previous value, new value, basis.',
      },
    },
    {
      path: '/data/meta.json',
      description: {
        ru: 'Версия набора, lastUpdated, schema note, ссылки.',
        en: 'Dataset version, lastUpdated, schema note, links.',
      },
    },
  ],
  methodologyUrl: 'https://arm.gorelikov.ae/#api-data',
  schemaNote: {
    ru: 'Статический JSON dump из сборки Vite (public/data). Не REST API: нет auth, вебхуков и auto-refresh. Поля профилей — см. CountryProfile в исходниках; changelog — id, date (ISO), iso3[], kind, text{ru,en}, sourceUrl?.',
    en: 'Static JSON dump from the Vite build (public/data). Not a REST API: no auth, webhooks, or auto-refresh. Profile fields match CountryProfile in source; changelog events: id, date (ISO), iso3[], kind, text{ru,en}, sourceUrl?.',
  },
  disclaimer: {
    ru: sources.disclaimer,
    en: 'Open sources only. Where figures are missing — “no data” / caveats. Not an intelligence product.',
  },
}

writeFileSync(join(outDir, 'meta.json'), `${JSON.stringify(meta, null, 2)}\n`)
console.log(
  `sync-public-data: ${meta.countryCount} countries, ${meta.changelogEventCount} events → public/data/ (${lastUpdated})`,
)

#!/usr/bin/env node
/**
 * Проверка до публикации: дубль страны, неверная единица, смесь периодов,
 * конфликт источников без журнала, расхождение файла с карточками.
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildModel, findErrors, loadInputs } from './observations-model.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const { countries, sources } = loadInputs()
const isos = countries.map((c) => c.iso3)
const dupIso = isos.filter((iso, i) => isos.indexOf(iso) !== i)
const { records, journal, buildErrors } = buildModel(countries, sources)
const errors = [...buildErrors, ...findErrors(records, journal)]
if (dupIso.length) errors.push(`дубль страны в наборе: ${dupIso.join(', ')}`)

const onDisk = JSON.parse(readFileSync(join(root, 'src/data/observations.json'), 'utf8'))
const journalDisk = JSON.parse(readFileSync(join(root, 'src/data/observation-journal.json'), 'utf8'))
if (JSON.stringify(onDisk) !== JSON.stringify(records)) {
  errors.push('observations.json разошёлся с карточками — запустите node scripts/build-observations.mjs')
}
if (JSON.stringify(journalDisk.entries) !== JSON.stringify(journal)) {
  errors.push('observation-journal.json разошёлся с карточками — запустите node scripts/build-observations.mjs')
}
if (journalDisk.updated !== sources.updated) {
  errors.push('дата журнала не равна sources.updated')
}

if (errors.length) {
  console.error(`check-observations: ${errors.length}`)
  for (const error of errors.slice(0, 50)) console.error(`- ${error}`)
  process.exit(1)
}
console.log(`check-observations: ok, ${records.length} записей, журнал ${journal.length}`)

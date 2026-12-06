#!/usr/bin/env node
/** Пишет src/data/observations.json и observation-journal.json из карточек. */
import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildModel, findErrors, loadInputs } from './observations-model.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const { countries, sources } = loadInputs()
const { records, journal, buildErrors } = buildModel(countries, sources)
const errors = [...buildErrors, ...findErrors(records, journal)]
if (errors.length) {
  console.error(`observations: ${errors.length} ошибок`)
  for (const error of errors.slice(0, 40)) console.error(`- ${error}`)
  process.exit(1)
}

const dataDir = join(root, 'src/data')
writeFileSync(join(dataDir, 'observations.json'), `${JSON.stringify(records, null, 2)}\n`)
writeFileSync(
  join(dataDir, 'observation-journal.json'),
  `${JSON.stringify({ updated: sources.updated, entries: journal }, null, 2)}\n`,
)
const byStatus = {}
for (const row of records) byStatus[row.status] = (byStatus[row.status] || 0) + 1
console.log(
  `observations: ${records.length} записей, журнал ${journal.length}, статусы ${JSON.stringify(byStatus)}`,
)

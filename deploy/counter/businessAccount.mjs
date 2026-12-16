#!/usr/bin/env node
import { randomBytes } from 'node:crypto'
import { access, rename, unlink, writeFile } from 'node:fs/promises'
import { digest, paidCountry, privateFile, readPack, validDay } from './businessAccess.mjs'
import { normalizeEmail, verifier } from './businessAuth.mjs'

const [command, input, day, ...countries] = process.argv.slice(2)
const usage = 'businessAccount.mjs issue|reset EMAIL YYYY-MM-DD ISO3 [ISO3 ...] | revoke EMAIL'
process.umask(0o027)

async function run() {
  const email = normalizeEmail(input)
  if (!email || !['issue', 'reset', 'revoke'].includes(command)) throw new Error(usage)
  const destination = await privateFile('accounts', digest(email))
  if (command === 'revoke') {
    if (day !== undefined) throw new Error(usage)
    await unlink(destination)
    console.log('Доступ отозван.')
    return
  }
  if (!validDay(day) || Date.parse(day) <= Date.now() ||
      !countries.length || !countries.every(paidCountry) ||
      new Set(countries).size !== countries.length) throw new Error(usage)
  if (command === 'reset') await access(destination)
  for (const country of countries) await readPack(await privateFile('packs', country), country)
  const licenseUntil = new Date(day).toISOString()
  const password = randomBytes(18).toString('base64url')
  const salt = randomBytes(16).toString('hex')
  const hash = await verifier(password, salt)
  const record = JSON.stringify({ version: 1, countries, licenseUntil, salt, hash })
  const file = command === 'issue' ? destination : destination + '.' + randomBytes(12).toString('hex')
  await writeFile(file, record, { flag: 'wx', mode: 0o640 })
  if (command === 'reset') await rename(file, destination)
  // Display once to the operator. Do not pipe this command into CI or a log.
  console.log(JSON.stringify({ email, countries, licenseUntil, password }))
}

try {
  await run()
} catch (error) {
  console.error(error.message === usage ? usage
    : error.code === 'EEXIST' ? 'Пользователь уже существует. Для смены пароля и прав используйте reset.'
      : 'Проверьте права на каталоги, наличие пользователя и пакетов для всех указанных стран.')
  process.exitCode = 1
}

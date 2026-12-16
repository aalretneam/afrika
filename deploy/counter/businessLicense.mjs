#!/usr/bin/env node
import { randomBytes } from 'node:crypto'
import { rename, unlink, writeFile } from 'node:fs/promises'
import { digest, paidCountry, privateFile, readPack, validDay } from './businessAccess.mjs'

const [command, id, arg, ...rest] = process.argv.slice(2)
const usage = 'businessLicense.mjs publish ISO3 FILE | issue ISO3 YYYY-MM-DD | revoke ID'
process.umask(0o027)

async function run() {
  if (rest.length || !id) throw new Error(usage)
  if (command === 'revoke' && /^[a-f0-9]{24}$/.test(id) && arg === undefined) {
    await unlink(await privateFile('licenses', id))
    console.log('Доступ отозван.')
    return
  }
  if (!paidCountry(id) || !arg) throw new Error(usage)
  const destination = await privateFile('packs', id)
  if (command === 'publish') {
    const pack = await readPack(arg, id)
    const tmp = destination + '.' + randomBytes(10).toString('hex')
    await writeFile(tmp, JSON.stringify(pack), { flag: 'wx', mode: 0o640 })
    await rename(tmp, destination)
    console.log(id, pack.asOf, 'Пакет установлен.')
    return
  }
  if (command !== 'issue' || !validDay(arg) || Date.parse(arg) <= Date.now()) throw new Error(usage)
  await readPack(destination, id)
  const licenseId = randomBytes(12).toString('hex')
  const key = licenseId + '.' + randomBytes(32).toString('base64url')
  const expiresAt = new Date(arg).toISOString()
  const record = { country: id, expiresAt, hash: digest(key) }
  await writeFile(await privateFile('licenses', licenseId), JSON.stringify(record),
    { flag: 'wx', mode: 0o640 })
  // One-time delivery to the operator. No key on disk or in the argument list.
  console.log(JSON.stringify({ id: licenseId, country: id, expiresAt, key }))
}

try {
  await run()
} catch (error) {
  console.error(error.message === usage ? usage
    : 'Не удалось выполнить команду. Проверьте права доступа, код страны, пакет и ID.')
  process.exitCode = 1
}

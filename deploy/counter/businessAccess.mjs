import { createHash, timingSafeEqual } from 'node:crypto'
import { readFile, realpath } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const repo = fileURLToPath(new URL('../../', import.meta.url))
const base = process.env.ARM_BUSINESS_DIR || '/var/lib/arm-business'
const keyPattern = /^([a-f0-9]{24})\.[\w-]{43}$/
const freeCountries = new Set(['ZMB', 'COD', 'TZA'])
export const paidCountry = code => typeof code === 'string' && /^[A-Z]{3}$/.test(code)
  && !freeCountries.has(code)
export const digest = key => createHash('sha256').update(key).digest('hex')

// Keep the private files out of the public checkout and nginx document root.
export async function privateFile(group, name) {
  if (!path.isAbsolute(base)) throw new Error('invalid directory')
  const dir = await realpath(path.join(base, group))
  if ([repo, '/var/www'].some(root => !path.relative(root, dir).startsWith('../'))) {
    throw new Error('public directory')
  }
  return path.join(dir, name + '.json')
}

export function validDay(value) {
  return typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value)
    && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value
}

const text = value => typeof value === 'string' && value.trim() !== ''
const amount = value => Number.isFinite(value) && value >= 0
const nullable = test => value => value === null || test(value)
const list = test => value => Array.isArray(value) && value.every(test)
const link = value => {
  if (!text(value)) return false
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && !url.username && !url.password
  } catch { return false }
}

// Fail closed on extra fields, including admin notes, as well as missing fields.
function exact(fields, optional = {}) {
  const entries = Object.entries(fields)
  return obj => obj && typeof obj === 'object' && !Array.isArray(obj)
    && entries.every(([k, test]) => Object.hasOwn(obj, k) && test(obj[k]))
    && Object.keys(obj).every(k => Object.hasOwn(fields, k)
      || (Object.hasOwn(optional, k) && optional[k](obj[k])))
}
const point = exact({
  year: v => Number.isInteger(v) && v > 1900, usd: amount, kg: nullable(amount),
  estimated: v => typeof v === 'boolean',
})
const partner = exact({ name: text, share: v => amount(v) && v <= 100 })
const marketFields = exact({
  hs: v => text(v) && /^\d{4}(?:\d\d)?$/.test(v), name: text, sector: text,
  series: v => list(point)(v) && v.length >= 2 && v.every((p, i) => !i || p.year > v[i - 1].year),
  partners: list(partner), supplierCount: nullable(v => Number.isInteger(v) && v >= 0),
  hhi: nullable(v => amount(v) && v <= 10000), note: text, check: text, url: link,
  partnerUrl: v => v === '' || link(v),
}, { seriesUrl: link })
const market = m => marketFields(m) && m.partners.reduce((sum, p) => sum + p.share, 0) <= 100.02
  && (m.partnerUrl !== ''
  || (m.partners.length === 0 && m.supplierCount === null && m.hhi === null))
const project = exact({
  id: text, name: text, sector: text, location: text, stage: text, date: validDay,
  amountUSD: nullable(amount), amountLabel: text, sponsor: text, timeline: text, summary: text,
  opportunity: text, check: text, source: text, url: link,
})
const packSchema = exact({
  country: paidCountry, asOf: validDay,
  markets: list(market), projects: list(project),
})

export async function readPack(file, country) {
  const raw = await readFile(file, 'utf8')
  if (Buffer.byteLength(raw) > 2 * 1024 * 1024) throw new Error('large pack')
  const pack = JSON.parse(raw)
  if (!packSchema(pack) || pack.country !== country
    || !pack.markets.length || !pack.projects.length
    || pack.markets.some(m => m.series.at(-1).year > Number(pack.asOf.slice(0, 4)))
    || pack.projects.some(project => project.date > pack.asOf)
    || new Set(pack.markets.map(m => m.hs)).size !== pack.markets.length
    || new Set(pack.projects.map(p => p.id)).size !== pack.projects.length) {
    throw new Error('invalid pack')
  }
  return pack
}

export async function readCredential(group, id) {
  try {
    const raw = await readFile(await privateFile(group, id), 'utf8')
    return { data: JSON.parse(raw), ref: { group, id, version: digest(raw) } }
  } catch (error) {
    if (error.code === 'ENOENT') return null
    throw error
  }
}

export async function keyGrant(key) {
  const match = typeof key === 'string' && keyPattern.exec(key)
  if (!match) return null
  const credential = await readCredential('licenses', match[1])
  const record = credential?.data
  if (typeof record?.hash !== 'string' || !/^[a-f0-9]{64}$/.test(record.hash)
    || !timingSafeEqual(Buffer.from(record.hash, 'hex'), Buffer.from(digest(key), 'hex'))
    || !paidCountry(record.country) || typeof record.expiresAt !== 'string'
    || !(Date.parse(record.expiresAt) > Date.now())) return null
  return {
    ref: credential.ref, email: null, countries: [record.country],
    licenseUntil: new Date(record.expiresAt).toISOString(),
  }
}

export async function unlock(country, key) {
  const grant = await keyGrant(key)
  if (!grant || !grant.countries.includes(country)) return null
  const pack = await readPack(await privateFile('packs', country), country)
  return { pack, expiresAt: grant.licenseUntil }
}

// Per-process rate limit for the single counter instance behind nginx.
const attempts = new Map()
export function retryAfter(ip, now = Date.now()) {
  for (const [key, slot] of attempts) {
    if (slot.until > now) break
    attempts.delete(key)
  }
  let slot = attempts.get(ip)
  if (!slot) {
    if (attempts.size >= 10000) return 60
    slot = { until: now + 60000, count: 0 }
    attempts.set(ip, slot)
  }
  return ++slot.count <= 12 ? 0 : Math.ceil((slot.until - now) / 1000)
}

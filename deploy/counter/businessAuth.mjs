import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { digest, keyGrant, paidCountry, privateFile, readCredential, readPack, retryAfter, unlock } from './businessAccess.mjs'

const derive = promisify(scrypt)
const placeholder = randomBytes(16).toString('hex')
const sessions = new Map()
const sessionMs = 8 * 60 * 60 * 1000
let checks = 0

export function normalizeEmail(value) {
  const email = typeof value === 'string' ? value.trim().toLowerCase() : ''
  return email.length <= 254 && /^[^\s@\p{Cc}]+@[^\s@\p{Cc}]+\.[^\s@\p{Cc}]+$/u.test(email)
    ? email : ''
}

export async function verifier(password, salt) {
  // 32 MiB per active check. The verifier format is versioned independently of the session.
  const hash = await derive(password, Buffer.from(salt, 'hex'), 32,
    { N: 2 ** 15, r: 8, p: 3, maxmem: 48 * 1024 * 1024 })
  return hash.toString('hex')
}

async function passwordGrant(email, password) {
  const credential = await readCredential('accounts', digest(email))
  const account = credential?.data
  // Do the expensive work even for unknown addresses. Never persist plaintext credentials.
  const salt = account?.salt || placeholder
  const hash = await verifier(password, salt)
  if (account?.version !== 1 || !/^[0-9a-f]{32}$/.test(account.salt)
    || !/^[0-9a-f]{64}$/.test(account.hash)
    || !timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(account.hash, 'hex'))
    || !Array.isArray(account.countries) || !account.countries.length
    || !account.countries.every(paidCountry)
    || typeof account.licenseUntil !== 'string'
    || !(Date.parse(account.licenseUntil) > Date.now())) return null
  return { ref: credential.ref, email, countries: account.countries, licenseUntil: account.licenseUntil }
}

function context(req) {
  const { host, origin, 'x-forwarded-proto': proto, 'sec-fetch-site': site } = req.headers
  if (site && site !== 'same-origin' && site !== 'none') return null
  if (proto === 'https' && host === 'arm.gorelikov.ae') {
    if ((req.method === 'POST' || origin) && origin !== 'https://arm.gorelikov.ae') return null
    return { name: '__Host-arm_business', flags: 'Path=/; Secure' }
  }
  // Development is limited to loopback origins, including the Vite proxy.
  if (proto || !/^(?:127\.0\.0\.1|localhost)(?::\d+)?$/.test(host)
    || (origin && origin !== 'http://' + host)) return null
  return { name: 'arm_business_dev', flags: 'Path=/api/business' }
}

function sessionId(req, name) {
  const prefix = name + '='
  for (const pair of (req.headers.cookie || '').split(';')) {
    if (pair.trim().startsWith(prefix)) return digest(pair.trim().slice(prefix.length))
  }
  return null
}

function cookie(ctx, value, maxAge) {
  return { 'Set-Cookie': ctx.name + '=' + value + '; ' + ctx.flags +
    '; HttpOnly; SameSite=Strict; Max-Age=' + maxAge }
}

function createSession(ctx, oldId, grant, send) {
  const now = Date.now()
  const until = Math.min(now + sessionMs, Date.parse(grant.licenseUntil))
  const seconds = Math.floor((until - now) / 1000)
  if (seconds < 1) return send(401, { ok: false, error: 'access_denied' })
  for (const [id, session] of sessions) {
    if (session.until <= now) sessions.delete(id)
  }
  sessions.delete(oldId)
  if (sessions.size >= 10000) return send(503, { ok: false, error: 'unavailable' })
  const token = randomBytes(32).toString('base64url')
  const { ref, ...identity } = grant
  const profile = { ok: true, ...identity, expiresAt: new Date(until).toISOString() }
  sessions.set(digest(token), { until, ref, profile })
  return send(200, profile, cookie(ctx, token, seconds))
}

async function currentSession(id) {
  const session = sessions.get(id)
  if (!session) return null
  const { group, id: recordId, version } = session.ref
  const record = await readCredential(group, recordId)
  // Revoke and reset must invalidate existing browser sessions on the next request.
  if (session.until <= Date.now() || record?.ref.version !== version) {
    sessions.delete(id)
    return null
  }
  return sessions.has(id) ? session.profile : null
}

function limited(send, delay) {
  send(429, { ok: false, error: 'rate_limited' }, { 'Retry-After': String(delay) })
}

async function login(ctx, id, body, send) {
  const fields = Object.keys(body)
  let grant
  if (fields.length === 1 && typeof body.key === 'string') {
    grant = await keyGrant(body.key.trim())
  } else if (fields.length === 2 && typeof body.email === 'string' && typeof body.password === 'string') {
    const email = normalizeEmail(body.email)
    if (!email || !body.password || body.password.length > 256) {
      return send(401, { ok: false, error: 'access_denied' })
    }
    const delay = retryAfter('account:' + digest(email))
    if (delay || checks >= 3) return limited(send, delay || 2)
    checks++
    try {
      grant = await passwordGrant(email, body.password)
    } finally {
      checks--
    }
  } else {
    return send(400, { ok: false, error: 'invalid_request' })
  }
  if (!grant) return send(401, { ok: false, error: 'access_denied' })
  return createSession(ctx, id, grant, send)
}

export async function businessRequest(req, url, ip, readJson, send) {
  const endpoint = url.pathname
  const legacy = endpoint === '/api/business-access'
  if (legacy || endpoint === '/api/business/login') {
    const delay = retryAfter('login:' + ip)
    if (delay) return limited(send, delay)
  }
  const ctx = context(req)
  if (!ctx) return send(403, { ok: false, error: 'origin' })
  const id = sessionId(req, ctx.name)
  const invalid = () => send(400, { ok: false, error: 'invalid_request' })
  if (legacy || endpoint === '/api/business/login' || endpoint === '/api/business/logout') {
    if (req.method !== 'POST' || url.search ||
      !/^application\/json(?:;|$)/i.test(req.headers['content-type'] || '')) return invalid()
    if (Number(req.headers['content-length']) > 2048) return send(413, { ok: false, error: 'too_large' })
    const body = await readJson(req, 2048).catch(() => null)
    if (!body) return invalid()
    if (legacy) {
      if (typeof body.country !== 'string' || typeof body.key !== 'string') return invalid()
      const result = await unlock(body.country, body.key)
      if (!result) return send(403, { ok: false, error: 'access_denied' })
      return send(200, { ok: true, ...result })
    }
    if (endpoint === '/api/business/login') return login(ctx, id, body, send)
    if (Object.keys(body).length) return invalid()
    sessions.delete(id)
    return send(200, { ok: true }, cookie(ctx, '', 0))
  }

  const pack = endpoint === '/api/business/pack'
  if (req.method !== 'GET' || (!pack && endpoint !== '/api/business/session')) return invalid()
  if (pack ? !/^\?country=[A-Z]{3}$/.test(url.search) : url.search) return invalid()
  const profile = await currentSession(id)
  if (!profile) return send(401, { ok: false, error: 'unauthorized' })
  if (!pack) return send(200, profile)
  const country = url.searchParams.get('country')
  if (!profile.countries.includes(country)) return send(403, { ok: false, error: 'access_denied' })
  const data = await readPack(await privateFile('packs', country), country)
  if (!sessions.has(id) || Date.parse(profile.expiresAt) <= Date.now()) {
    return send(401, { ok: false, error: 'unauthorized' })
  }
  return send(200, { ok: true, pack: data, expiresAt: profile.expiresAt })
}

#!/usr/bin/env node
/**
 * Свой счётчик посещений для arm.gorelikov.ae (127.0.0.1 only).
 * Данные: JSON-файл. Статистика: /stats/?token=… и /api/stats?token=…
 */
import http from 'node:http'
import https from 'node:https'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { spawn } from 'node:child_process'
import { URL } from 'node:url'
import { retryAfter, unlock } from './businessAccess.mjs'
import {
  BRIEF_LIMITS,
  parseReachableContacts,
} from './briefContact.mjs'

const HOST = process.env.ARM_COUNTER_HOST || '127.0.0.1'
const PORT = Number(process.env.ARM_COUNTER_PORT || 4317)
const DATA_DIR = process.env.ARM_COUNTER_DATA || '/var/lib/arm-visit-counter'
const DATA_FILE = path.join(DATA_DIR, 'data.json')
const TOKEN_FILE =
  process.env.ARM_COUNTER_TOKEN_FILE || '/etc/arm-visit-counter/token'
const COOKIE = 'arm_vid'
const DAY_KEEP = 120

function todayKey(d = new Date()) {
  return d.toISOString().slice(0, 10)
}

function emptyStore() {
  return {
    totalHits: 0,
    uniqueVisitors: 0,
    today: todayKey(),
    days: {},
    referrers: {},
    paths: {},
    countries: {},
    lastHits: [],
  }
}

function ensureDirs() {
  fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o755 })
  fs.mkdirSync(path.dirname(TOKEN_FILE), { recursive: true, mode: 0o755 })
}

function loadToken() {
  ensureDirs()
  if (fs.existsSync(TOKEN_FILE)) {
    return fs.readFileSync(TOKEN_FILE, 'utf8').trim()
  }
  const t = crypto.randomBytes(18).toString('base64url')
  fs.writeFileSync(TOKEN_FILE, t + '\n', { mode: 0o600 })
  return t
}

function loadStore() {
  ensureDirs()
  if (!fs.existsSync(DATA_FILE)) return emptyStore()
  try {
    return { ...emptyStore(), ...JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')) }
  } catch {
    return emptyStore()
  }
}

function saveStore(store) {
  ensureDirs()
  const tmp = DATA_FILE + '.tmp'
  fs.writeFileSync(tmp, JSON.stringify(store, null, 2))
  fs.renameSync(tmp, DATA_FILE)
}

function pruneDays(store) {
  const keys = Object.keys(store.days || {}).sort()
  while (keys.length > DAY_KEEP) {
    const k = keys.shift()
    delete store.days[k]
  }
}

function bumpMap(map, key, max = 40) {
  if (!key) return
  const k = String(key).slice(0, 160)
  map[k] = (map[k] || 0) + 1
  const entries = Object.entries(map).sort((a, b) => b[1] - a[1])
  if (entries.length > max) {
    for (const [drop] of entries.slice(max)) delete map[drop]
  }
}

function parseCookies(header) {
  const out = {}
  if (!header) return out
  for (const part of header.split(';')) {
    const i = part.indexOf('=')
    if (i < 0) continue
    out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim())
  }
  return out
}

function readBody(req) {
  return new Promise((resolve) => {
    const chunks = []
    let n = 0
    req.on('data', (c) => {
      n += c.length
      if (n > 8192) {
        resolve({})
        req.destroy()
        return
      }
      chunks.push(c)
    })
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'))
      } catch {
        resolve({})
      }
    })
    req.on('error', () => resolve({}))
  })
}

function json(res, code, obj, extraHeaders = {}) {
  const body = JSON.stringify(obj)
  res.writeHead(code, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders,
  })
  res.end(body)
}

// Токен и chat id только из env процесса. Не писать их в лог, ответ или файл.
const TELEGRAM_TOKEN_RE = /^[0-9]{6,15}:[A-Za-z0-9_-]{20,}$/
const TELEGRAM_CHAT_RE = /^-?[0-9]{1,20}$/
const ANALYTICS_LIMITS = BRIEF_LIMITS
const analyticsHits = new Map()
const ticketNonces = new Map()
const TICKET_MIN_MS = 2500
const TICKET_MAX_MS = 30 * 60 * 1000
const ALLOWED_BRIEF_ORIGINS = new Set([
  'https://arm.gorelikov.ae',
  'http://127.0.0.1:5173',
  'http://localhost:5173',
  'http://127.0.0.1:4173',
  'http://localhost:4173',
])

function telegramConfig() {
  const token = String(process.env.TELEGRAM_BOT_TOKEN || '').trim()
  const chatId = String(process.env.TELEGRAM_CHAT_ID || '').trim()
  if (!token || !chatId) return null
  if (!TELEGRAM_TOKEN_RE.test(token) || !TELEGRAM_CHAT_RE.test(chatId)) return null
  return { token, chatId }
}

/** Optional SOCKS5(h) for Bot API only. Env TELEGRAM_SOCKS — never log credentials. */
function parseSocksUrl(raw) {
  const text = String(raw || '').trim()
  if (!text) return null
  let parsed
  try {
    parsed = new URL(text)
  } catch {
    return null
  }
  if (parsed.protocol !== 'socks5:' && parsed.protocol !== 'socks5h:') return null
  const host = parsed.hostname
  const port = Number(parsed.port || 1080)
  if (!host || !Number.isFinite(port) || port < 1 || port > 65535) return null
  return {
    remoteDns: parsed.protocol === 'socks5h:',
    host,
    port,
    user: decodeURIComponent(parsed.username || ''),
    pass: decodeURIComponent(parsed.password || ''),
  }
}

function telegramSocksConfig() {
  return parseSocksUrl(process.env.TELEGRAM_SOCKS)
}

function logTelegramState() {
  const token = String(process.env.TELEGRAM_BOT_TOKEN || '').trim()
  const chatId = String(process.env.TELEGRAM_CHAT_ID || '').trim()
  const socks = telegramSocksConfig()
  const socksLabel = socks ? 'on' : process.env.TELEGRAM_SOCKS ? 'invalid' : 'off'
  // Fingerprint for VPS "is new server.mjs deployed?" checks (no secrets).
  const sendPath = socks ? 'curl-socks' : 'https-direct'
  if (!token || !chatId) {
    console.log(`telegram analytics: not configured; socks=${socksLabel}; send=${sendPath}`)
    return
  }
  if (!TELEGRAM_TOKEN_RE.test(token) || !TELEGRAM_CHAT_RE.test(chatId)) {
    console.log(`telegram analytics: env format rejected; socks=${socksLabel}; send=${sendPath}`)
    return
  }
  console.log(`telegram analytics: configured; socks=${socksLabel}; send=${sendPath}`)
}

const TELEGRAM_API_HOST = 'api.telegram.org'
const TELEGRAM_API_PORT = 443

function formatSocksProxyUrl(socks) {
  const scheme = socks.remoteDns ? 'socks5h' : 'socks5'
  const auth = socks.user
    ? `${encodeURIComponent(socks.user)}:${encodeURIComponent(socks.pass)}@`
    : ''
  return `${scheme}://${auth}${socks.host}:${socks.port}`
}

function scrubTelegramLog(text) {
  return String(text || '')
    .replace(/[0-9]{6,15}:[A-Za-z0-9_-]{20,}/g, '<TOKEN>')
    .replace(/-?[0-9]{6,20}/g, '<NUM>')
    .slice(0, 160)
}

/**
 * SOCKS sends go through curl: same path Artem verified with getMe as www-data.
 * Hand-rolled Node SOCKS+TLS was flaky (port-80 createConnection, handshake races).
 */
function sendTelegramViaSocks(token, chatId, text, socks) {
  const payload = JSON.stringify({
    chat_id: chatId,
    text,
    disable_web_page_preview: true,
  })
  const proxyUrl = formatSocksProxyUrl(socks)
  return new Promise((resolve) => {
    const fail = (reason) => {
      console.log(`telegram send: fail ${reason}`)
      resolve({ ok: false, error: 'telegram_failed' })
    }
    const args = [
      '-sS',
      '--max-time',
      '20',
      '-x',
      proxyUrl,
      '-X',
      'POST',
      `https://${TELEGRAM_API_HOST}/bot${token}/sendMessage`,
      '-H',
      'Content-Type: application/json',
      '-w',
      '\n%{http_code}',
      '--data-binary',
      '@-',
    ]
    const child = spawn('curl', args, { stdio: ['pipe', 'pipe', 'pipe'] })
    let stdout = ''
    let stderr = ''
    child.stdout.on('data', (chunk) => {
      stdout += chunk.toString('utf8')
    })
    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString('utf8')
    })
    child.on('error', (err) => {
      fail(err && err.code === 'ENOENT' ? 'curl_missing' : 'curl_spawn')
    })
    child.on('close', (code) => {
      const trimmed = stdout.replace(/\s+$/, '')
      const nl = trimmed.lastIndexOf('\n')
      const httpCode = nl >= 0 ? trimmed.slice(nl + 1).trim() : trimmed.trim()
      const body = nl >= 0 ? trimmed.slice(0, nl) : ''
      if (stderr.trim()) {
        console.log(`telegram send: curl_stderr ${scrubTelegramLog(stderr)}`)
      }
      if (code !== 0 && httpCode !== '200') {
        fail(httpCode ? `curl_exit_${code}_http_${httpCode}` : `curl_exit_${code}`)
        return
      }
      if (httpCode !== '200') {
        fail(`http_${httpCode || '000'}`)
        return
      }
      try {
        const data = JSON.parse(body)
        if (data && data.ok === true) {
          resolve({ ok: true })
          return
        }
        const errCode = data && data.error_code != null ? String(data.error_code) : '?'
        // description is usually safe (e.g. "chat not found") but scrub numbers anyway
        const desc = scrubTelegramLog((data && data.description) || '')
        fail(`api_${errCode}_${desc || 'ok_false'}`)
      } catch {
        fail('bad_json')
      }
    })
    child.stdin.on('error', () => fail('curl_stdin'))
    child.stdin.end(payload)
  })
}

function cleanField(value, max, multiline) {
  if (typeof value !== 'string') return null
  let text = ''
  for (const ch of value) {
    const code = ch.codePointAt(0)
    if (code === 9 || code === 10 || code === 13) {
      if (multiline) text += ch === '\r' ? '\n' : ch
      continue
    }
    if (code < 32 || code === 127) continue
    text += ch
  }
  text = text.replace(/\n{3,}/g, '\n\n').trim()
  if (!text || text.length > max) return null
  return text
}

function readJsonLimited(req, max = 16384) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let n = 0
    let failed = false
    req.on('data', (chunk) => {
      if (failed) return
      n += chunk.length
      if (n > max) {
        failed = true
        reject(Object.assign(new Error('too_large'), { code: 'too_large' }))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      if (failed) return
      const raw = Buffer.concat(chunks).toString('utf8')
      if (!raw.trim()) {
        reject(Object.assign(new Error('bad_json'), { code: 'bad_json' }))
        return
      }
      try {
        const parsed = JSON.parse(raw)
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          reject(Object.assign(new Error('bad_json'), { code: 'bad_json' }))
          return
        }
        resolve(parsed)
      } catch {
        reject(Object.assign(new Error('bad_json'), { code: 'bad_json' }))
      }
    })
    req.on('error', () => {
      if (!failed) reject(Object.assign(new Error('bad_json'), { code: 'bad_json' }))
    })
  })
}

function clientIp(req) {
  const real = String(req.headers['x-real-ip'] || '').split(',')[0].trim()
  if (real) return real.slice(0, 64)
  return String(req.socket.remoteAddress || 'local').slice(0, 64)
}

function allowAnalytics(ip) {
  const now = Date.now()
  const windowMs = 10 * 60 * 1000
  const prev = analyticsHits.get(ip) || []
  const fresh = prev.filter((ts) => now - ts < windowMs)
  if (fresh.length >= 8) {
    analyticsHits.set(ip, fresh)
    return false
  }
  fresh.push(now)
  analyticsHits.set(ip, fresh)
  if (analyticsHits.size > 4000) {
    for (const [key, times] of analyticsHits) {
      if (!times.some((ts) => now - ts < windowMs)) analyticsHits.delete(key)
    }
  }
  return true
}

/** Origin present → must match site/dev. Missing Origin allowed (curl, some same-origin). */
function briefOriginOk(req) {
  const origin = String(req.headers.origin || '').trim().replace(/\/$/, '')
  if (!origin) return true
  if (ALLOWED_BRIEF_ORIGINS.has(origin)) return true
  try {
    const host = new URL(origin).hostname.toLowerCase()
    return host === 'arm.gorelikov.ae' || host === '127.0.0.1' || host === 'localhost'
  } catch {
    return false
  }
}

function ticketSecret() {
  return TOKEN || 'arm-brief-ticket'
}

function issueBriefTicket() {
  const issued = Date.now().toString(36)
  const nonce = crypto.randomBytes(8).toString('hex')
  const payload = `${issued}.${nonce}`
  const sig = crypto.createHmac('sha256', ticketSecret()).update(payload).digest('base64url')
  return `${payload}.${sig}`
}

function consumeBriefTicket(raw) {
  const ticket = String(raw || '').trim()
  if (!ticket || ticket.length > ANALYTICS_LIMITS.ticket) return false
  const parts = ticket.split('.')
  if (parts.length !== 3) return false
  const [issued36, nonce, sig] = parts
  if (!/^[0-9a-z]+$/i.test(issued36) || !/^[0-9a-f]{16}$/i.test(nonce)) return false
  if (!/^[A-Za-z0-9_-]+$/.test(sig)) return false
  const payload = `${issued36}.${nonce}`
  const expect = crypto.createHmac('sha256', ticketSecret()).update(payload).digest('base64url')
  const sigBuf = Buffer.from(sig)
  const expBuf = Buffer.from(expect)
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) return false
  const issued = Number.parseInt(issued36, 36)
  if (!Number.isFinite(issued)) return false
  const age = Date.now() - issued
  if (age < TICKET_MIN_MS || age > TICKET_MAX_MS) return false
  pruneTicketNonces()
  if (ticketNonces.has(nonce)) return false
  ticketNonces.set(nonce, Date.now())
  return true
}

function pruneTicketNonces() {
  const now = Date.now()
  if (ticketNonces.size < 2000) {
    for (const [nonce, at] of ticketNonces) {
      if (now - at > TICKET_MAX_MS) ticketNonces.delete(nonce)
    }
    return
  }
  for (const [nonce, at] of ticketNonces) {
    if (now - at > TICKET_MAX_MS) ticketNonces.delete(nonce)
  }
}

function handleBriefTicket(req, res) {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, { Allow: 'GET' })
    res.end()
    return
  }
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET')
    json(res, 405, { ok: false, error: 'method' })
    return
  }
  if (!briefOriginOk(req)) {
    json(res, 403, { ok: false, error: 'origin' })
    return
  }
  if (!allowAnalytics(clientIp(req) + ':ticket')) {
    json(res, 429, { ok: false, error: 'rate_limited' })
    return
  }
  json(res, 200, { ok: true, ticket: issueBriefTicket() })
}

function sendTelegram(token, chatId, text) {
  const socks = telegramSocksConfig()
  if (socks) {
    return sendTelegramViaSocks(token, chatId, text, socks)
  }

  const payload = JSON.stringify({
    chat_id: chatId,
    text,
    disable_web_page_preview: true,
  })
  return new Promise((resolve) => {
    // Direct path: must set port 443 explicitly (https default is fine here
    // without a custom createConnection).
    const req = https.request(
      {
        hostname: TELEGRAM_API_HOST,
        port: TELEGRAM_API_PORT,
        method: 'POST',
        path: `/bot${token}/sendMessage`,
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(payload),
        },
        timeout: 12000,
        servername: TELEGRAM_API_HOST,
      },
      (resp) => {
        const chunks = []
        resp.on('data', (chunk) => {
          if (chunks.reduce((sum, item) => sum + item.length, 0) < 65536) chunks.push(chunk)
        })
        resp.on('end', () => {
          if (resp.statusCode !== 200) {
            console.log(`telegram send: fail http_${resp.statusCode}`)
            resolve({ ok: false, error: 'telegram_failed' })
            return
          }
          try {
            const data = JSON.parse(Buffer.concat(chunks).toString('utf8'))
            resolve(
              data && data.ok === true
                ? { ok: true }
                : { ok: false, error: 'telegram_failed' },
            )
          } catch {
            resolve({ ok: false, error: 'telegram_failed' })
          }
        })
      },
    )
    req.on('timeout', () => {
      req.destroy()
      console.log('telegram send: fail timeout')
      resolve({ ok: false, error: 'telegram_failed' })
    })
    req.on('error', (err) => {
      const code = err && err.code ? String(err.code) : 'error'
      console.log(`telegram send: fail ${code}`)
      resolve({ ok: false, error: 'telegram_failed' })
    })
    req.end(payload)
  })
}

async function handleAnalyticsRequest(req, res) {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, { Allow: 'POST' })
    res.end()
    return
  }
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    json(res, 405, { ok: false, error: 'method' })
    return
  }
  if (!briefOriginOk(req)) {
    req.resume()
    json(res, 403, { ok: false, error: 'origin' })
    return
  }
  const ctype = String(req.headers['content-type'] || '')
  if (!ctype.toLowerCase().includes('application/json')) {
    req.resume()
    json(res, 415, { ok: false, error: 'invalid' })
    return
  }
  const declared = Number(req.headers['content-length'] || 0)
  if (Number.isFinite(declared) && declared > 16384) {
    req.resume()
    json(res, 413, { ok: false, error: 'too_large' })
    return
  }
  if (!allowAnalytics(clientIp(req))) {
    req.resume()
    json(res, 429, { ok: false, error: 'rate_limited' })
    return
  }

  let body
  try {
    body = await readJsonLimited(req)
  } catch (err) {
    const code = err && err.code === 'too_large' ? 413 : 400
    json(res, code, { ok: false, error: code === 413 ? 'too_large' : 'invalid' })
    return
  }

  // Honeypot: bots fill hidden "website". Fake success, no Telegram.
  const honey = typeof body.website === 'string' ? body.website.trim() : ''
  if (honey) {
    json(res, 200, { ok: true })
    return
  }

  if (!consumeBriefTicket(body.ticket)) {
    json(res, 400, { ok: false, error: 'ticket' })
    return
  }

  const name = cleanField(body.name, ANALYTICS_LIMITS.name, false)
  const contactRaw = cleanField(body.contact, ANALYTICS_LIMITS.contact, false) || ''
  const emailRaw = cleanField(body.email, ANALYTICS_LIMITS.email, false) || ''
  const country = cleanField(body.country, ANALYTICS_LIMITS.country, false)
  const need = cleanField(body.need, ANALYTICS_LIMITS.need, true)
  if (!name || !country || !need) {
    json(res, 400, { ok: false, error: 'invalid' })
    return
  }

  const contacts = parseReachableContacts(contactRaw, emailRaw)
  if (!contacts.ok) {
    json(res, 400, { ok: false, error: 'contact' })
    return
  }

  const cfg = telegramConfig()
  if (!cfg) {
    json(res, 503, { ok: false, error: 'not_configured' })
    return
  }
  const lines = ['Заявка на аналитику', `Имя: ${name}`]
  if (contacts.phone) lines.push(`Телефон: ${contacts.phone}`)
  if (contacts.telegram) lines.push(`Telegram: @${contacts.telegram}`)
  if (contacts.email) lines.push(`Email: ${contacts.email}`)
  lines.push(`Страна: ${country}`, `Что нужно: ${need}`)
  const sent = await sendTelegram(cfg.token, cfg.chatId, lines.join('\n'))
  if (!sent.ok) {
    json(res, 502, { ok: false, error: 'telegram_failed' })
    return
  }
  json(res, 200, { ok: true })
}

function htmlStats(store, token) {
  const day = todayKey()
  const days = Object.entries(store.days || {})
    .sort((a, b) => (a[0] < b[0] ? 1 : -1))
    .slice(0, 30)
  const top = (map) =>
    Object.entries(map || {})
      .sort((a, b) => b[1] - a[1])
      .slice(0, 15)
  const row = (k, v) =>
    `<tr><td>${escapeHtml(k)}</td><td style="text-align:right">${v}</td></tr>`

  return `<!doctype html>
<html lang="ru"><head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<meta name="robots" content="noindex,nofollow"/>
<title>Статистика · arm.gorelikov.ae</title>
<style>
  :root{--bg:#0c1612;--fg:#e8f0ea;--muted:#8aa396;--line:#1e332a;--accent:#c4a35a}
  *{box-sizing:border-box} body{margin:0;font:15px/1.45 Manrope,system-ui,sans-serif;background:var(--bg);color:var(--fg)}
  main{max-width:880px;margin:0 auto;padding:2rem 1.25rem 4rem}
  h1{font:600 1.6rem Syne,system-ui,sans-serif;margin:0 0 .35rem}
  .muted{color:var(--muted)} .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:.75rem;margin:1.25rem 0 2rem}
  .card{border:1px solid var(--line);padding:1rem;border-radius:10px;background:#101c17}
  .card b{display:block;font-size:1.55rem;color:var(--accent)}
  table{width:100%;border-collapse:collapse;margin:0 0 1.75rem}
  th,td{padding:.45rem .35rem;border-bottom:1px solid var(--line);text-align:left}
  th{color:var(--muted);font-weight:500;font-size:.8rem}
  a{color:var(--accent)}
</style></head><body><main>
  <h1>Свой счётчик · arm.gorelikov.ae</h1>
  <p class="muted">Токен защищает эту страницу. JSON: <a href="/api/stats?token=${encodeURIComponent(token)}">/api/stats</a></p>
  <div class="grid">
    <div class="card"><span class="muted">Всего просмотров</span><b>${store.totalHits}</b></div>
    <div class="card"><span class="muted">Уникальные (cookie)</span><b>${store.uniqueVisitors}</b></div>
    <div class="card"><span class="muted">Сегодня (${day})</span><b>${(store.days[day] && store.days[day].hits) || 0}</b></div>
    <div class="card"><span class="muted">Уник. сегодня</span><b>${(store.days[day] && store.days[day].uniques) || 0}</b></div>
  </div>
  <h2>По дням (30)</h2>
  <table><thead><tr><th>День</th><th>Просмотры</th><th>Уник.</th></tr></thead><tbody>
  ${days.map(([d, v]) => `<tr><td>${d}</td><td style="text-align:right">${v.hits || 0}</td><td style="text-align:right">${v.uniques || 0}</td></tr>`).join('') || '<tr><td colspan="3">пока пусто</td></tr>'}
  </tbody></table>
  <h2>Страницы</h2>
  <table><thead><tr><th>Путь</th><th>Hits</th></tr></thead><tbody>
  ${top(store.paths).map(([k, v]) => row(k, v)).join('') || '<tr><td colspan="2">—</td></tr>'}
  </tbody></table>
  <h2>Рефереры</h2>
  <table><thead><tr><th>Источник</th><th>Hits</th></tr></thead><tbody>
  ${top(store.referrers).map(([k, v]) => row(k, v)).join('') || '<tr><td colspan="2">—</td></tr>'}
  </tbody></table>
  <h2>Открытия стран (панель)</h2>
  <table><thead><tr><th>Страна</th><th>Открытий</th></tr></thead><tbody>
  ${top(store.countries).map(([k, v]) => row(k, v)).join('') || '<tr><td colspan="2">—</td></tr>'}
  </tbody></table>
  <h2>Последние хиты</h2>
  <table><thead><tr><th>Время (UTC)</th><th>Путь / событие</th></tr></thead><tbody>
  ${(store.lastHits || []).slice().reverse().map((h) => row(h.at || '', `${h.path || ''}${h.country ? ' · ' + h.country : ''}`)).join('') || '<tr><td colspan="2">—</td></tr>'}
  </tbody></table>
</main></body></html>`
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

const TOKEN = loadToken()
let store = loadStore()

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`)
  const pathname = url.pathname.replace(/\/+$/, '') || '/'

  // Keep country keys out of visit stats, URLs, Telegram and wildcard CORS.
  if (pathname === '/api/business-access') {
    const retry = retryAfter(clientIp(req))
    if (retry) {
      json(res, 429, { ok: false, error: 'rate_limited' }, { 'Retry-After': String(retry) })
      return
    }
    const origin = req.headers.origin
    if ((origin && !ALLOWED_BRIEF_ORIGINS.has(origin))
      || (req.headers['x-forwarded-proto'] && req.headers['x-forwarded-proto'] !== 'https')) {
      json(res, 403, { ok: false, error: 'access_denied' })
      return
    }
    if (req.method !== 'POST' || url.search
      || !/^application\/json(?:;|$)/i.test(req.headers['content-type'] || '')) {
      json(res, 400, { ok: false, error: 'invalid_request' })
      return
    }
    const body = await readJsonLimited(req, 2048).catch(() => null)
    if (!body || typeof body.key !== 'string' || typeof body.country !== 'string') {
      json(res, 400, { ok: false, error: 'invalid_request' })
      return
    }
    try {
      const result = await unlock(body.country, body.key)
      if (result) json(res, 200, { ok: true, ...result })
      else json(res, 403, { ok: false, error: 'access_denied' })
    } catch {
      json(res, 503, { ok: false, error: 'unavailable' })
    }
    return
  }

  // Ticket for brief form (HMAC + min fill time). No secrets in the response.
  if (pathname === '/api/brief-ticket') {
    try {
      handleBriefTicket(req, res)
    } catch {
      if (!res.headersSent) json(res, 500, { ok: false, error: 'invalid' })
    }
    return
  }

  // /api/brief-request is canonical; /api/analytics-request kept as alias (old clients /
  // bookmarks). Prefer brief-request in the UI — "analytics" in the path is often blocked.
  if (pathname === '/api/brief-request' || pathname === '/api/analytics-request') {
    try {
      await handleAnalyticsRequest(req, res)
    } catch {
      if (!res.headersSent) json(res, 500, { ok: false, error: 'telegram_failed' })
    }
    return
  }

  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    })
    res.end()
    return
  }

  if (
    (req.method === 'GET' || req.method === 'POST') &&
    (pathname === '/api/visit' || pathname === '/visit')
  ) {
    const body = req.method === 'POST' ? await readBody(req) : {}
    const cookies = parseCookies(req.headers.cookie)
    let vid = cookies[COOKIE]
    let isNew = false
    if (!vid || vid.length < 8) {
      vid = crypto.randomBytes(16).toString('hex')
      isNew = true
    }

    const day = todayKey()
    if (!store.days[day]) store.days[day] = { hits: 0, uniques: 0, seen: {} }
    store.days[day].hits += 1
    store.totalHits += 1

    if (isNew || !store.days[day].seen[vid]) {
      store.days[day].seen[vid] = 1
      store.days[day].uniques += 1
      if (isNew) store.uniqueVisitors += 1
    }

    const pathHit = String(body.path || url.searchParams.get('path') || '/').slice(0, 160)
    const refRaw =
      body.referrer ||
      url.searchParams.get('ref') ||
      req.headers.referer ||
      'direct'
    let ref = 'direct'
    try {
      if (refRaw && refRaw !== 'direct') {
        const u = new URL(refRaw)
        ref = u.host === 'arm.gorelikov.ae' ? 'self' : u.host
      }
    } catch {
      ref = String(refRaw).slice(0, 80)
    }
    bumpMap(store.paths, pathHit)
    bumpMap(store.referrers, ref)

    const country = body.country || url.searchParams.get('country')
    if (country) bumpMap(store.countries, String(country).slice(0, 80))

    store.lastHits = (store.lastHits || []).slice(-79)
    store.lastHits.push({
      at: new Date().toISOString(),
      path: pathHit,
      country: country || undefined,
    })

    pruneDays(store)
    // trim seen maps to avoid unbounded growth (keep today's only detailed)
    for (const [d, v] of Object.entries(store.days)) {
      if (d !== day && v.seen) delete v.seen
    }
    saveStore(store)

    const secure =
      String(req.headers['x-forwarded-proto'] || '').includes('https') ||
      url.protocol === 'https:'
    const setCookie = `${COOKIE}=${vid}; Path=/; Max-Age=31536000; SameSite=Lax${
      secure ? '; Secure' : ''
    }; HttpOnly`
    json(
      res,
      200,
      {
        ok: true,
        totalHits: store.totalHits,
        todayHits: store.days[day].hits,
        uniqueVisitors: store.uniqueVisitors,
      },
      {
        'Set-Cookie': setCookie,
        'Access-Control-Allow-Origin': '*',
      },
    )
    return
  }

  if (req.method === 'GET' && (pathname === '/api/public' || pathname === '/public')) {
    const day = todayKey()
    json(res, 200, {
      totalHits: store.totalHits,
      todayHits: (store.days[day] && store.days[day].hits) || 0,
      uniqueVisitors: store.uniqueVisitors,
    })
    return
  }

  const qToken = url.searchParams.get('token') || ''
  const authed = qToken && qToken === TOKEN

  if (req.method === 'GET' && (pathname === '/api/stats' || pathname === '/stats.json')) {
    if (!authed) {
      json(res, 401, { error: 'token required' })
      return
    }
    const { days, ...rest } = store
    const daysClean = {}
    for (const [d, v] of Object.entries(days || {})) {
      daysClean[d] = { hits: v.hits || 0, uniques: v.uniques || 0 }
    }
    json(res, 200, { ...rest, days: daysClean, generatedAt: new Date().toISOString() })
    return
  }

  if (
    req.method === 'GET' &&
    (pathname === '/stats' || pathname === '/stats/' || pathname === '/')
  ) {
    // '/' only when Host is counter directly — nginx maps /stats/
    if (pathname === '/' && !url.searchParams.has('token') && req.headers['x-forwarded-prefix'] !== '/stats') {
      json(res, 404, { error: 'not found' })
      return
    }
    if (!authed) {
      res.writeHead(401, { 'Content-Type': 'text/html; charset=utf-8' })
      res.end(
        '<!doctype html><meta charset=utf-8><title>401</title><p>Нужен ?token=… (см. /etc/arm-visit-counter/token на сервере)</p>',
      )
      return
    }
    res.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex',
    })
    res.end(htmlStats(store, TOKEN))
    return
  }

  json(res, 404, { error: 'not found' })
})

server.listen(PORT, HOST, () => {
  console.log(`arm-visit-counter on http://${HOST}:${server.address().port}`)
  console.log(`stats token file: ${TOKEN_FILE}`)
  logTelegramState()
})

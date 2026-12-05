#!/usr/bin/env node
/**
 * Свой счётчик посещений для arm.gorelikov.ae (127.0.0.1 only).
 * Данные: JSON-файл. Статистика: /stats/?token=… и /api/stats?token=…
 */
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { URL } from 'node:url'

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
  console.log(`arm-visit-counter on http://${HOST}:${PORT}`)
  console.log(`stats token file: ${TOKEN_FILE}`)
})

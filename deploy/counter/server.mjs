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
import dns from 'node:dns'
import net from 'node:net'
import tls from 'node:tls'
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

// Токен и chat id только из env процесса. Не писать их в лог, ответ или файл.
const TELEGRAM_TOKEN_RE = /^[0-9]{6,15}:[A-Za-z0-9_-]{20,}$/
const TELEGRAM_CHAT_RE = /^-?[0-9]{1,20}$/
const ANALYTICS_LIMITS = { name: 80, contact: 160, country: 80, need: 2000 }
const analyticsHits = new Map()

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
  if (!token || !chatId) {
    console.log(`telegram analytics: not configured; socks=${socksLabel}`)
    return
  }
  if (!TELEGRAM_TOKEN_RE.test(token) || !TELEGRAM_CHAT_RE.test(chatId)) {
    console.log(`telegram analytics: env format rejected; socks=${socksLabel}`)
    return
  }
  console.log(`telegram analytics: configured; socks=${socksLabel}`)
}

function readExact(socket, length) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let n = 0
    const onData = (chunk) => {
      chunks.push(chunk)
      n += chunk.length
      if (n < length) return
      socket.off('data', onData)
      socket.off('error', onError)
      socket.off('close', onClose)
      const buf = Buffer.concat(chunks)
      if (buf.length > length) socket.unshift(buf.subarray(length))
      resolve(buf.subarray(0, length))
    }
    const onError = (err) => {
      socket.off('data', onData)
      socket.off('close', onClose)
      reject(err)
    }
    const onClose = () => {
      socket.off('data', onData)
      socket.off('error', onError)
      reject(new Error('socks_closed'))
    }
    socket.on('data', onData)
    socket.once('error', onError)
    socket.once('close', onClose)
  })
}

function socks5Connect(proxy, destHost, destPort, timeoutMs) {
  return new Promise((resolve, reject) => {
    const socket = net.connect({ host: proxy.host, port: proxy.port })
    let settled = false
    const fail = (err) => {
      if (settled) return
      settled = true
      socket.destroy()
      reject(err instanceof Error ? err : new Error(String(err)))
    }
    const ok = (value) => {
      if (settled) return
      settled = true
      resolve(value)
    }
    socket.setTimeout(timeoutMs)
    socket.once('timeout', () => fail(new Error('socks_timeout')))
    socket.once('error', fail)
    socket.once('connect', () => {
      ;(async () => {
        if (proxy.user) {
          socket.write(Buffer.from([0x05, 0x02, 0x00, 0x02]))
        } else {
          socket.write(Buffer.from([0x05, 0x01, 0x00]))
        }
        const method = await readExact(socket, 2)
        if (method[0] !== 0x05) throw new Error('socks_version')
        if (method[1] === 0x02) {
          const user = Buffer.from(proxy.user, 'utf8')
          const pass = Buffer.from(proxy.pass, 'utf8')
          if (user.length > 255 || pass.length > 255) throw new Error('socks_auth_len')
          socket.write(
            Buffer.concat([Buffer.from([0x01, user.length]), user, Buffer.from([pass.length]), pass]),
          )
          const auth = await readExact(socket, 2)
          if (auth[1] !== 0x00) throw new Error('socks_auth')
        } else if (method[1] !== 0x00) {
          throw new Error('socks_method')
        }

        let addr
        if (proxy.remoteDns) {
          const hostBuf = Buffer.from(destHost, 'ascii')
          if (hostBuf.length < 1 || hostBuf.length > 255) throw new Error('socks_host')
          addr = Buffer.concat([Buffer.from([0x03, hostBuf.length]), hostBuf])
        } else {
          const looked = await dns.promises.lookup(destHost, { family: 4 })
          const parts = looked.address.split('.').map((x) => Number(x))
          if (parts.length !== 4 || parts.some((x) => !Number.isFinite(x))) throw new Error('socks_dns')
          addr = Buffer.from([0x01, parts[0], parts[1], parts[2], parts[3]])
        }
        const portBuf = Buffer.alloc(2)
        portBuf.writeUInt16BE(destPort)
        socket.write(Buffer.concat([Buffer.from([0x05, 0x01, 0x00]), addr, portBuf]))
        const head = await readExact(socket, 4)
        if (head[0] !== 0x05 || head[1] !== 0x00) throw new Error('socks_connect')
        if (head[3] === 0x01) await readExact(socket, 6)
        else if (head[3] === 0x03) {
          const len = (await readExact(socket, 1))[0]
          await readExact(socket, len + 2)
        } else if (head[3] === 0x04) await readExact(socket, 18)
        else throw new Error('socks_bind_addr')

        socket.setTimeout(0)
        socket.removeAllListeners('timeout')
        socket.removeAllListeners('error')
        ok(socket)
      })().catch(fail)
    })
  })
}

const TELEGRAM_API_HOST = 'api.telegram.org'
const TELEGRAM_API_PORT = 443

function tlsConnectViaSocks(socks, hostname, port, timeoutMs) {
  return socks5Connect(socks, hostname, port, timeoutMs).then(
    (plain) =>
      new Promise((resolve, reject) => {
        const socket = tls.connect(
          {
            socket: plain,
            servername: hostname,
            ALPNProtocols: ['http/1.1'],
          },
          () => resolve(socket),
        )
        socket.once('error', reject)
      }),
  )
}

/** Read one HTTP/1.1 response (headers + body) from a TLS socket. */
function readHttpResponse(socket, timeoutMs) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let total = 0
    const timer = setTimeout(() => {
      cleanup()
      reject(new Error('http_timeout'))
    }, timeoutMs)
    const cleanup = () => {
      clearTimeout(timer)
      socket.off('data', onData)
      socket.off('error', onError)
      socket.off('end', onEnd)
    }
    const tryParse = () => {
      const buf = Buffer.concat(chunks)
      const sep = buf.indexOf('\r\n\r\n')
      if (sep < 0) return null
      const head = buf.subarray(0, sep).toString('latin1')
      const match = /^HTTP\/1\.[01] (\d{3})/.exec(head)
      if (!match) {
        cleanup()
        reject(new Error('http_bad_status'))
        return true
      }
      const statusCode = Number(match[1])
      const headers = head.split('\r\n').slice(1)
      let contentLength = null
      for (const line of headers) {
        const i = line.indexOf(':')
        if (i < 0) continue
        if (line.slice(0, i).trim().toLowerCase() === 'content-length') {
          contentLength = Number(line.slice(i + 1).trim())
        }
      }
      const bodyStart = sep + 4
      if (contentLength != null) {
        if (buf.length < bodyStart + contentLength) return null
        cleanup()
        resolve({
          statusCode,
          body: buf.subarray(bodyStart, bodyStart + contentLength).toString('utf8'),
        })
        return true
      }
      // No Content-Length: wait for end (Connection: close)
      return null
    }
    const onData = (chunk) => {
      total += chunk.length
      if (total > 65536) {
        cleanup()
        reject(new Error('http_too_large'))
        return
      }
      chunks.push(chunk)
      tryParse()
    }
    const onError = (err) => {
      cleanup()
      reject(err)
    }
    const onEnd = () => {
      const buf = Buffer.concat(chunks)
      const sep = buf.indexOf('\r\n\r\n')
      if (sep < 0) {
        cleanup()
        reject(new Error('http_truncated'))
        return
      }
      const head = buf.subarray(0, sep).toString('latin1')
      const match = /^HTTP\/1\.[01] (\d{3})/.exec(head)
      cleanup()
      if (!match) {
        reject(new Error('http_bad_status'))
        return
      }
      resolve({
        statusCode: Number(match[1]),
        body: buf.subarray(sep + 4).toString('utf8'),
      })
    }
    socket.on('data', onData)
    socket.once('error', onError)
    socket.once('end', onEnd)
  })
}

function sendTelegramViaSocks(token, chatId, text, socks) {
  const payload = JSON.stringify({
    chat_id: chatId,
    text,
    disable_web_page_preview: true,
  })
  return new Promise((resolve) => {
    const fail = (reason) => {
      console.log(`telegram send: fail ${reason}`)
      resolve({ ok: false, error: 'telegram_failed' })
    }
    ;(async () => {
      // Always CONNECT to :443. Custom https.createConnection often gets port 80
      // from Node's http defaults — that breaks TLS-over-SOCKS.
      const socket = await tlsConnectViaSocks(
        socks,
        TELEGRAM_API_HOST,
        TELEGRAM_API_PORT,
        10000,
      )
      const path = `/bot${token}/sendMessage`
      const req =
        `POST ${path} HTTP/1.1\r\n` +
        `Host: ${TELEGRAM_API_HOST}\r\n` +
        'Content-Type: application/json\r\n' +
        `Content-Length: ${Buffer.byteLength(payload)}\r\n` +
        'Connection: close\r\n' +
        '\r\n' +
        payload
      socket.write(req)
      const resp = await readHttpResponse(socket, 15000)
      socket.destroy()
      if (resp.statusCode !== 200) {
        fail(`http_${resp.statusCode}`)
        return
      }
      try {
        const data = JSON.parse(resp.body)
        if (data && data.ok === true) {
          resolve({ ok: true })
          return
        }
        fail('api_ok_false')
      } catch {
        fail('bad_json')
      }
    })().catch((err) => {
      const reason =
        err && err.message
          ? String(err.message).replace(/[^a-z0-9_]/gi, '_').slice(0, 40)
          : 'socks_error'
      fail(reason)
    })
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
  if (!telegramConfig()) {
    req.resume()
    json(res, 503, { ok: false, error: 'not_configured' })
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

  const name = cleanField(body.name, ANALYTICS_LIMITS.name, false)
  const contact = cleanField(body.contact, ANALYTICS_LIMITS.contact, false)
  const country = cleanField(body.country, ANALYTICS_LIMITS.country, false)
  const need = cleanField(body.need, ANALYTICS_LIMITS.need, true)
  if (!name || !contact || !country || !need) {
    json(res, 400, { ok: false, error: 'invalid' })
    return
  }

  const cfg = telegramConfig()
  if (!cfg) {
    json(res, 503, { ok: false, error: 'not_configured' })
    return
  }
  const text = [
    'Заявка на аналитику',
    `Имя: ${name}`,
    `Контакт: ${contact}`,
    `Страна: ${country}`,
    `Что нужно: ${need}`,
  ].join('\n')
  const sent = await sendTelegram(cfg.token, cfg.chatId, text)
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
  console.log(`arm-visit-counter on http://${HOST}:${PORT}`)
  console.log(`stats token file: ${TOKEN_FILE}`)
  logTelegramState()
})

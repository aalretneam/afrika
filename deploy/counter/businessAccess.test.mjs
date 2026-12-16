import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { once } from 'node:events'
import { request as httpRequest } from 'node:http'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { digest, readPack, retryAfter } from './businessAccess.mjs'

const sample = {
  country: 'KEN', asOf: '2026-01-02',
  markets: [{
    hs: '340250', name: 'Sample', sector: 'Test',
    series: [2024, 2025].map(year => ({ year, usd: 1, kg: null, estimated: false })),
    partners: [{ name: 'Example', share: 100 }], supplierCount: 1, hhi: 10000,
    note: 'Test', check: 'Test', url: 'https://example.org', partnerUrl: 'https://example.org',
  }],
  projects: [{
    id: 'test', name: 'Example', sector: 'Test', location: 'Example', stage: 'Draft',
    date: '2025-12-31', amountUSD: null, amountLabel: 'Unknown', sponsor: 'Test',
    timeline: 'Unknown', summary: 'Test', opportunity: 'Test', check: 'Test',
    source: 'Sample', url: 'https://example.org',
  }],
}

test('rate window is separate for each IP and expires', () => {
  for (let i = 0; i < 12; i++) assert.equal(retryAfter('a', 100), 0)
  assert.equal(retryAfter('a', 1100), 59)
  assert.equal(retryAfter('b', 1100), 0)
  assert.equal(retryAfter('a', 60100), 0)
})

test('optional series URL and explicit missing supplier statistics', async t => {
  const dir = mkdtempSync(path.join(tmpdir(), 'arm-market-test-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const file = path.join(dir, 'pack.json')
  const pack = structuredClone(sample)
  const row = pack.markets[0]
  row.seriesUrl = 'https://example.org/series'
  row.partnerUrl = ''
  writeFileSync(file, JSON.stringify(pack))
  await assert.rejects(readPack(file, 'KEN'))
  Object.assign(row, { supplierCount: null, hhi: null, partners: [] })
  writeFileSync(file, JSON.stringify(pack))
  assert.deepEqual(await readPack(file, 'KEN'), pack)
  for (const projectsOnly of [true, false]) {
    const partial = { ...pack, [projectsOnly ? 'markets' : 'projects']: [] }
    writeFileSync(file, JSON.stringify(partial))
    await assert.rejects(readPack(file, 'KEN'))
  }
  writeFileSync(file, JSON.stringify({ ...pack, markets: [{ ...row, series: [row.series[0]] }] }))
  await assert.rejects(readPack(file, 'KEN'))
  writeFileSync(file, JSON.stringify({ ...pack, asOf: '2001-01-01' }))
  await assert.rejects(readPack(file, 'KEN'))
  row.seriesUrl = 'http://example.org/insecure'
  writeFileSync(file, JSON.stringify(pack))
  await assert.rejects(readPack(file, 'KEN'))
})

async function fixture(t) {
  const dir = mkdtempSync(path.join(tmpdir(), 'arm-business-test-'))
  for (const group of ['packs', 'licenses', 'accounts']) mkdirSync(path.join(dir, group))
  const options = {
    cwd: new URL('.', import.meta.url),
    env: {
      ARM_BUSINESS_DIR: dir, ARM_COUNTER_HOST: '127.0.0.1', ARM_COUNTER_PORT: '0',
      ARM_COUNTER_DATA: dir, ARM_COUNTER_TOKEN_FILE: path.join(dir, 'token'),
    },
  }
  const cli = (...args) => spawnSync(process.execPath, ['businessLicense.mjs', ...args], options)
  const account = (...args) => spawnSync(process.execPath, ['businessAccount.mjs', ...args], options)
  const file = path.join(dir, 'sample.json')
  const server = spawn(process.execPath, ['server.mjs'], options)
  t.after(() => {
    server.kill()
    rmSync(dir, { recursive: true, force: true })
  })
  let logs = ''
  server.stdout.on('data', chunk => { logs += chunk })
  server.stderr.on('data', chunk => { logs += chunk })
  await Promise.race([once(server.stdout, 'data'), once(server, 'exit')])
  const base = logs.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0]
  assert.ok(base, 'Local counter server failed to start')
  return { dir, file, cli, account, base, logs: () => logs }
}

test('CLI, private data and local HTTP server', { timeout: 15000 }, async t => {
  const { dir, file, cli, base, logs } = await fixture(t)
  for (const country of ['ZMB', 'COD', 'TZA']) {
    writeFileSync(path.join(dir, 'packs', country + '.json'), JSON.stringify({ ...sample, country }))
    assert.notEqual(cli('issue', country, '2099-01-01').status, 0)
  }
  writeFileSync(file, JSON.stringify(sample))
  assert.notEqual(cli('issue', 'KEN', '2099-01-01').status, 0)
  assert.notEqual(cli('publish', 'XYZ', file).status, 0)
  assert.equal(cli('publish', 'KEN', file).status, 0)
  for (const invalid of ['2000-01-01', '2099-02-30']) {
    assert.notEqual(cli('issue', 'KEN', invalid).status, 0)
  }
  const { key, id } = JSON.parse(cli('issue', 'KEN', '2099-01-01').stdout)
  const license = path.join(dir, 'licenses', id + '.json')
  const record = JSON.parse(readFileSync(license))
  assert.equal(record.hash.length, 64)
  assert.ok(!JSON.stringify(record).includes(key))
  const url = base + '/api/business-access'
  const body = JSON.stringify({ country: 'KEN', key })
  const post = (payload = body, headers = {}) => fetch(url, {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: payload,
  })

  assert.equal((await fetch(url)).status, 400)
  assert.equal((await post('{')).status, 400)
  assert.equal((await post(body, { Origin: 'https://example.org' })).status, 403)
  for (const payload of [{ country: 'UGA', key }, { country: 'KEN', key: 'invalid' },
    { country: 'KEN', key: id + '.' + 'x'.repeat(43) }]) {
    const denied = await post(JSON.stringify(payload))
    assert.equal(denied.status, 403)
    assert.deepEqual(await denied.json(), { ok: false, error: 'access_denied' })
  }
  const success = await post()
  assert.equal(success.status, 200)
  assert.equal(success.headers.get('cache-control'), 'no-store')
  assert.equal(success.headers.get('access-control-allow-origin'), null)
  assert.deepEqual(await success.json(), { ok: true, pack: sample, expiresAt: record.expiresAt })
  writeFileSync(license, JSON.stringify({ ...record, expiresAt: '2020-01-01T00:00:00Z' }))
  assert.equal((await post()).status, 403)
  writeFileSync(license, JSON.stringify(record))
  const broken = structuredClone(sample)
  broken.projects[0].internalNote = 'Private'
  writeFileSync(file, JSON.stringify(broken))
  assert.notEqual(cli('publish', 'KEN', file).status, 0)
  assert.equal((await post()).status, 200)
  writeFileSync(path.join(dir, 'packs', 'KEN.json'), JSON.stringify(broken))
  assert.equal((await post()).status, 503)
  assert.equal(cli('revoke', id).status, 0)
  assert.equal((await post()).status, 403)
  await post()
  const limited = await post()
  assert.equal(limited.status, 429)
  assert.ok(Number(limited.headers.get('retry-after')) > 0)
  assert.equal((await fetch(base + '/api/brief-ticket')).status, 200)
  assert.equal((await (await fetch(base + '/api/public')).json()).totalHits, 0)
  assert.equal((await fetch(base + '/api/visit')).status, 200)
  assert.ok(!logs().includes(key))
  assert.ok(!readFileSync(path.join(dir, 'data.json'), 'utf8').includes(key))
})

async function businessApi(t) {
  const local = await fixture(t)
  const { dir, file, cli, base } = local
  for (const country of ['KEN', 'UGA', 'GHA']) {
    writeFileSync(file, JSON.stringify({ ...sample, country }))
    assert.equal(cli('publish', country, file).status, 0)
  }
  async function request(route, { body, cookie, ...headers } = {}) {
    const response = await fetch(base + '/api/business/' + route, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { 'Content-Type': 'application/json', Origin: base, Cookie: cookie || '', ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    assert.equal(response.headers.get('cache-control'), 'no-store')
    assert.equal(response.headers.get('access-control-allow-origin'), null)
    assert.equal(response.headers.get('cross-origin-resource-policy'), 'same-origin')
    return response
  }
  const login = async (body, previous) => {
    const response = await request('login', { body, cookie: previous })
    assert.equal(response.status, 200)
    const cookie = response.headers.get('set-cookie')
    assert.match(cookie, /^arm_business_dev=[a-zA-Z0-9_-]{43}; /)
    assert.match(cookie, /HttpOnly; SameSite=Strict; Max-Age=\d+/)
    const profile = await response.json()
    assert.deepEqual(Object.keys(profile).sort(), ['countries', 'email', 'expiresAt', 'licenseUntil', 'ok'])
    assert.equal(profile.ok, true)
    assert.ok(Date.parse(profile.expiresAt) > Date.now())
    assert.ok(Date.parse(profile.expiresAt) <= Date.now() + 8 * 60 * 60 * 1000)
    assert.ok(Date.parse(profile.expiresAt) <= Date.parse(profile.licenseUntil))
    return { profile, cookie: cookie.split(';')[0] }
  }
  const record = email => path.join(dir, 'accounts', digest(email) + '.json')
  return { ...local, request, login, record }
}

test('Account grants, session refresh, password reset and revocation', { timeout: 20000 }, async t => {
  const { account, request, login, record, logs } = await businessApi(t)
  const email = 'reader@example.org'
  const until = '2099-01-01'
  const issue = (...args) => account('issue', email, ...args)
  assert.notEqual(account('reset', email, until, 'KEN').status, 0)
  assert.notEqual(account('issue', 'invalid', until, 'KEN').status, 0)
  assert.notEqual(issue('2000-01-01', 'KEN').status, 0)
  assert.notEqual(issue(until, 'ZMB').status, 0)
  assert.notEqual(issue(until, 'KEN', 'NGA').status, 0)
  assert.notEqual(issue(until, 'KEN', 'KEN').status, 0)
  const issued = issue(until, 'KEN', 'UGA')
  assert.equal(issued.status, 0)
  const { password } = JSON.parse(issued.stdout)
  const raw = readFileSync(record(email), 'utf8')
  assert.ok(!raw.includes(password) && !raw.includes(email))
  assert.equal(JSON.parse(raw).hash.length, 64)
  assert.notEqual(issue(until, 'KEN').status, 0)
  assert.equal((await request('session')).status, 401)
  assert.equal((await request('pack?country=KEN')).status, 401)
  for (const body of [{ email, password: 'no' }, { email: 'unknown@example.org', password }]) {
    const denied = await request('login', { body })
    assert.equal(denied.status, 401)
    assert.equal(denied.headers.get('set-cookie'), null)
    assert.deepEqual(await denied.json(), { ok: false, error: 'access_denied' })
  }
  const { profile, cookie } = await login({ email: email.toUpperCase(), password })
  assert.equal(profile.email, email)
  assert.deepEqual(profile.countries, ['KEN', 'UGA'])
  assert.deepEqual(await (await request('session', { cookie })).json(), profile)
  for (const country of profile.countries) {
    const granted = await request('pack?country=' + country, { cookie })
    assert.deepEqual(await granted.json(), {
      ok: true, pack: { ...sample, country }, expiresAt: profile.expiresAt,
    })
  }
  assert.equal((await request('pack?country=GHA', { cookie })).status, 403)
  const replaced = account('reset', email, until, 'GHA')
  assert.equal(replaced.status, 0)
  assert.equal((await request('session', { cookie })).status, 401)
  assert.equal((await request('pack?country=KEN', { cookie })).status, 401)
  assert.equal((await request('login', { body: { email, password } })).status, 401)
  const reset = JSON.parse(replaced.stdout)
  const credentials = { email, password: reset.password }
  assert.notEqual(credentials.password, password)
  const next = await login(credentials)
  assert.deepEqual(next.profile.countries, ['GHA'])
  assert.equal((await request('pack?country=UGA', { cookie: next.cookie })).status, 403)
  const rotated = await login(credentials, next.cookie)
  assert.equal((await request('session', { cookie: next.cookie })).status, 401)
  assert.equal(account('revoke', email).status, 0)
  assert.equal((await request('pack?country=GHA', { cookie: rotated.cookie })).status, 401)
  assert.equal((await request('login', { body: credentials })).status, 401)
  assert.ok(![email, password, reset.password, cookie].some(secret => logs().includes(secret)))
})

test('Key-only sessions, logout, expiration, bad requests and origin checks', { timeout: 15000 }, async t => {
  const { cli, dir, request, login } = await businessApi(t)
  const { key, id } = JSON.parse(cli('issue', 'KEN', '2099-01-01').stdout)
  const body = { key }
  const license = path.join(dir, 'licenses', id + '.json')
  const record = JSON.parse(readFileSync(license))
  const licenseUntil = new Date(Date.now() + 60000).toISOString()
  writeFileSync(license, JSON.stringify({ ...record, expiresAt: licenseUntil }))
  assert.equal((await request('login', { body, Origin: 'https://other.invalid' })).status, 403)
  assert.equal((await request('login', { body, 'X-Forwarded-Proto': 'http' })).status, 403)
  assert.equal((await request('login', { body, 'Content-Type': 'text/plain' })).status, 400)
  assert.equal((await request('login?ref=test', { body })).status, 400)
  assert.equal((await request('login', { body: { key, email: 'test@example.org' } })).status, 400)
  const { cookie, profile } = await login(body)
  assert.equal(profile.email, null)
  assert.equal(profile.expiresAt, licenseUntil)
  assert.deepEqual(profile.countries, ['KEN'])
  assert.equal((await request('pack?country=UGA', { cookie })).status, 403)
  assert.equal((await request('pack?country=KEN&country=UGA', { cookie })).status, 400)
  assert.equal((await request('logout', { body: {}, cookie, Origin: 'https://other.invalid' })).status, 403)
  assert.equal((await request('session', { cookie, 'Sec-Fetch-Site': 'cross-site' })).status, 403)
  assert.equal((await request('session', { cookie })).status, 200)
  const out = await request('logout', { body: {}, cookie })
  assert.equal(out.status, 200)
  assert.match(out.headers.get('set-cookie'), /Max-Age=0/)
  assert.equal((await request('session', { cookie })).status, 401)
  const active = await login(body)
  assert.equal(cli('revoke', id).status, 0)
  assert.equal((await request('session', { cookie: active.cookie })).status, 401)
  writeFileSync(license, JSON.stringify({ ...record, expiresAt: '2021-01-01T00:00:00Z' }))
  assert.equal((await request('login', { body })).status, 401)
})

test('Cookies are HTTPS-only for the deployed hostname', { timeout: 15000 }, async t => {
  const { base, cli } = await businessApi(t)
  const { key } = JSON.parse(cli('issue', 'KEN', '2099-01-01').stdout)
  function throughProxy(headers) {
    return new Promise((resolve, reject) => {
      const request = httpRequest(base + '/api/business/login', {
        method: 'POST',
        headers: {
          Host: 'arm.gorelikov.ae', 'Content-Type': 'application/json',
          'X-Forwarded-Proto': 'https', ...headers,
        },
      }, response => {
        response.resume()
        resolve(response)
      })
      request.on('error', reject)
      request.end(JSON.stringify({ key }))
    })
  }
  const Origin = 'https://arm.gorelikov.ae'
  assert.equal((await throughProxy({})).statusCode, 403)
  assert.equal((await throughProxy({ Origin, 'X-Forwarded-Proto': 'http' })).statusCode, 403)
  assert.equal((await throughProxy({ Origin: 'http://localhost:5173' })).statusCode, 403)
  const response = await throughProxy({ Origin })
  assert.equal(response.statusCode, 200)
  const cookie = response.headers['set-cookie'][0]
  assert.match(cookie, /^__Host-arm_business=[a-zA-Z0-9_-]{43}; Path=\/; Secure; HttpOnly; SameSite=Strict;/)
  assert.doesNotMatch(cookie, /Domain=/i)
})

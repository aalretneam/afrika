import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { once } from 'node:events'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { readPack, retryAfter } from './businessAccess.mjs'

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

test('CLI, private data and local HTTP server', { timeout: 15000 }, async t => {
  const dir = mkdtempSync(path.join(tmpdir(), 'arm-business-test-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  for (const group of ['packs', 'licenses']) mkdirSync(path.join(dir, group))
  const options = {
    cwd: new URL('.', import.meta.url),
    env: {
      ARM_BUSINESS_DIR: dir, ARM_COUNTER_HOST: '127.0.0.1', ARM_COUNTER_PORT: '0',
      ARM_COUNTER_DATA: dir, ARM_COUNTER_TOKEN_FILE: path.join(dir, 'token'),
    },
  }
  const cli = (...args) => spawnSync(process.execPath, ['businessLicense.mjs', ...args], options)
  const file = path.join(dir, 'sample.json')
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
  const server = spawn(process.execPath, ['server.mjs'], options)
  t.after(() => server.kill())
  let logs = ''
  server.stdout.on('data', chunk => { logs += chunk })
  server.stderr.on('data', chunk => { logs += chunk })
  await Promise.race([once(server.stdout, 'data'), once(server, 'exit')])
  const base = logs.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0]
  assert.ok(base, 'Local counter server failed to start')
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
  assert.ok(!logs.includes(key))
  assert.ok(!readFileSync(path.join(dir, 'data.json'), 'utf8').includes(key))
})

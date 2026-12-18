// Load the same modules as the browser, without listening on a port or fetching data.
import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { paidCountry } from '../deploy/counter/businessAccess.mjs'
const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, watch: null, hmr: false, ws: false },
  appType: 'custom',
  optimizeDeps: { noDiscovery: true, include: [] },
})
const near = (actual, expected) =>
  assert.ok(Math.abs(actual - expected) < 1e-6, String(actual) + ' != ' + expected)
try {
  const { deal, sample, starting, rental, rentalExample, validPack, stats } =
    await server.ssrLoadModule('/src/business/model.ts')
  const { free, chooseMarkets, isFree, observe, watchAlert } =
    await server.ssrLoadModule('/src/business/catalog.ts')
  const { evaluate, demoValues, stringifyFields, initialValues } = await server.ssrLoadModule(
    '/src/business/scenarios.ts',
  )
  const { evidence } = await server.ssrLoadModule('/src/business/research.ts')
  assert.equal(Object.keys(evidence).length, 5)
  assert.deepEqual(Object.keys(free), ['ZMB', 'COD', 'NAM'])
  assert.ok(!isFree('KEN') && paidCountry('KEN'))
  assert.ok(!isFree('TZA') && paidCountry('TZA'))
  for (const [country, pack] of Object.entries(free)) {
    assert.ok(isFree(country) && !paidCountry(country))
    assert.ok(validPack(pack, country), country)
    assert.equal(pack.markets.length, country === 'ZMB' ? 12 : 5)
    assert.equal(pack.projects.length, country === 'ZMB' ? 6 : 4)
    for (const m of pack.markets) {
      const s = stats(m)
      assert.equal(s.last.year, 2025)
      assert.ok(s.previous)
      assert.equal(m.partners.length, 3)
      assert.ok(m.supplierCount >= 3)
      assert.ok(m.hhi >= 10000 / m.supplierCount - 1)
      assert.ok(m.partners.reduce((total, x) => total + x.share ** 2, 0) <= m.hhi + 3)
      assert.ok(m.partners.every((x, i) => i === 0 || x.share <= m.partners[i - 1].share))
      assert.ok(m.url.includes('cmdCode=' + m.hs))
      assert.equal(m.series.length, country === 'ZMB' ? 4 : 2)
      if (country === 'ZMB') near(s.cagr, 100 * (Math.cbrt(s.last.usd / m.series[0].usd) - 1))
      else assert.equal(s.cagr, null)
    }
  }
  const z = free.ZMB
  const m = z.markets[0]
  const p = z.projects[0]
  assert.equal(m.hs, '340250')
  for (const overrides of [
    { country: 'BRO' },
    { asOf: '2026-02-31' },
    { projects: [] },
    { markets: [] },
    { markets: [m, m] },
    { markets: [{ ...m, series: [m.series[0]] }] },
    { markets: [{ ...m, hhi: 10001 }] },
    {
      markets: [
        {
          ...m,
          partners: [
            { name: 'a', share: 80 },
            { name: 'b', share: 60 },
          ],
        },
      ],
    },
    { projects: [{ ...p, date: '2027-01-02' }] },
    { projects: [{ ...p, url: 'http://example.org' }] },
  ]) {
    assert.ok(!validPack({ ...z, ...overrides }, 'ZMB'))
  }
  const estimated = stats({ ...m, series: [m.series[2], { ...m.series[3], estimated: true }] })
  assert.equal(estimated.unit, null)
  assert.equal(estimated.mass, null)
  assert.equal(stats({ ...m, series: [m.series[0], m.series[2]] }).growth, null)
  assert.equal(stats({ ...m, series: [{ ...m.series[2], usd: 0 }, m.series[3]] }).growth, null)
  const pumps = chooseMarkets(z.markets, '841370', '', 'size', false)
  assert.equal(pumps.length, 1)
  assert.ok(stats(pumps[0]).unusualWeight)
  const rising = chooseMarkets(z.markets, '', '', 'growth', true)
  assert.ok(rising.length > 0)
  for (const item of rising) {
    const s = stats(item)
    assert.ok(s.growth > 0 && s.mass > 0 && !s.unusualWeight)
  }
  const cost = deal(sample, starting)
  near(cost.border, 10000)
  near(cost.duty, 2500)
  near(cost.extra, 1000)
  near(cost.vat, 2160)
  near(cost.capital, 16952.9)
  near(cost.cost, 14792.9)
  near(cost.profit, 4207.1)
  near(cost.required, 1.85)
  near(cost.margin, 4207.1 / 190)
  assert.ok(cost.match)
  assert.ok(!deal(sample, { ...starting, budget: 16000 }).match)
  assert.ok(!deal(sample, { ...starting, period: 89 }).match)
  near(deal({ ...sample, deductible: 0 }, starting).profit, 2047.1)
  near(deal({ ...sample, finance: 12, days: 120 }, starting).finance, (cost.capital * 0.12 * 120) / 365)
  const stressed = deal({ ...sample, fx: 10 }, starting)
  near(stressed.profit, 19000 / 1.1 - 14792.9)
  assert.ok(!stressed.match)
  const limits = stringifyFields(starting)
  assert.equal(evaluate('trade', initialValues('trade', false), limits), null)
  for (const field of [{ qty: '1.2' }, { duty: '' }, { vat: '101' }, { price: '0' }, { fx: '-100' }]) {
    assert.equal(evaluate('trade', { ...demoValues('trade'), ...field }, limits), null)
  }
  const goal = { ...starting, period: 36 }
  const asset = rental(rentalExample, goal)
  near(asset.capital, 27000)
  near(asset.net, 1025)
  near(asset.months, 27000 / 1025)
  near(asset.required, 64)
  assert.ok(asset.match)
  assert.ok(!rental(rentalExample, { ...goal, period: 26 }).match)
  assert.equal(rental({ ...rentalExample, utilization: 0 }, goal).months, null)
  assert.equal(rental({ ...rentalExample, utilization: 0 }, goal).margin, null)
  const w = observe(m, z.asOf, { mode: 'trade', values: demoValues('trade'), limits })
  assert.equal(watchAlert(w, m), null)
  assert.ok(watchAlert(w, undefined))
  assert.ok(watchAlert(w, { ...m, url: 'https://example.org/' }))
  assert.ok(watchAlert(w, { ...m, hhi: m.hhi + 1 }))
  assert.ok(watchAlert(observe(p, z.asOf), { ...p, stage: 'Завершён' }))
  assert.ok(
    watchAlert(
      observe(m, z.asOf, { mode: 'trade', values: { ...demoValues('trade'), fx: '10' }, limits }),
      m,
    ),
  )
  console.log('OK · 3 страны, 22 рынка, 14 проектов, 5 выводов ОЭСР, расчёты и оповещения.')
  console.log('Рост стоимости и массы по Замбии:', rising.map((x) => x.hs + ' ' + x.name).join(', '))
} finally {
  await server.close()
}

#!/usr/bin/env node
/**
 * Build DRC B2B content from the captured dose JSON and the user CSV.
 * Does not invent contacts. Empty fields stay empty.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const store = '/cursor/stores/bc-01a2127a-8889-7d32-b933-d2f25a09af76/internal/drc-b2b-dose-data'
const org = JSON.parse(readFileSync(join(store, 'dose-ORG.json'), 'utf8'))
const comp = JSON.parse(readFileSync(join(store, 'dose-COMP.json'), 'utf8'))
const vpk = JSON.parse(readFileSync(join(store, 'dose-VPK.json'), 'utf8'))
const tend = JSON.parse(readFileSync(join(store, 'dose-TEND.json'), 'utf8'))

const slug = (name) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9а-яё]+/gi, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 72)

const hsFrom = (role) => {
  const codes = [...role.matchAll(/\b(401110|841370|842121|841850|843780)\b/g)].map((m) => m[1])
  return [...new Set(codes)].join(', ')
}

const reliability = (st) => (st === 'офиц.' ? 'офиц.' : st === 'смешан.' ? 'смешан.' : 'вторич.')

const nicheHs = {
  Инвестиции: 'Все ниши',
  Госзакупки: 'Все ниши (госзакупки)',
  'Local content': 'Все ниши',
  Таможня: 'Все ниши',
  'Контроль качества': 'Все ниши',
  Министерства: 'Все ниши',
  Правительство: 'Все ниши',
  Ассоциации: 'Все ниши',
  Россия: 'Все ниши',
  Госкомпании: 'Все ниши',
  Энергетика: 'Все ниши',
  Водоснабжение: '841370, 842121',
}

const projectsFor = (name, cat, role) => {
  const n = name + ' ' + role
  const ids = []
  if (/CEP-O|REGIDESO|PAAEPA|P513301|вод/i.test(n) && /CEP-O|REGIDESO|водн/i.test(name + cat))
    ids.push('cod-kinshasa-water')
  if (/ADPI|SNEL|Инга|Inga/i.test(n)) ids.push('cod-inga-preparation')
  if (/SCTP|Matadi Gateway|AGL — Africa Global Logistics, Западная|Banana|Банана/i.test(n))
    ids.push('cod-banana-port')
  if (/Lobito|SNCC|Лобиту/i.test(n)) ids.push('cod-lobito-corridor')
  if (name.startsWith('Министерство водных')) ids.push('cod-kinshasa-water', 'cod-inga-preparation')
  return [...new Set(ids)]
}

function row(item, bucket) {
  const role = item.role || ''
  const hs = bucket === 'comp' ? hsFrom(role) || item.cat : nicheHs[item.cat] || hsFrom(role) || 'Все ниши'
  let head = item.head || ''
  if (/не установлен|не подтвержд|НЕ ПОДТВЕРЖДЕНО|ФИО атташе/i.test(head)) head = ''
  const sources = String(item.src || '')
    .split(/\s*;\s*/)
    .map((s) => s.trim())
    .filter((s) => /^https?:\/\//.test(s))
  return {
    id: slug(item.name),
    bucket,
    type: item.cat,
    name: item.name,
    hs,
    head,
    web: item.site || '',
    email: item.email || '',
    phone: item.phone || '',
    addr: item.addr || '',
    role: [role, item.note].filter(Boolean).join(' '),
    sources,
    reliability: reliability(item.st),
    projects: projectsFor(item.name, item.cat, role),
  }
}

const orgs = [...org.map((item) => row(item, 'inst')), ...comp.map((item) => row(item, 'comp'))]

const industry = orgs.find((o) => o.name.startsWith('Министерство промышленности'))
if (industry) {
  industry.head =
    'Justin Kalumba Mwana-Ngongo - министр промышленности ad interim с ноября 2025 года (сайт министерства; ACP 08.12.2026). Страница Primature «Suminwa II» указывает его только как министра предпринимательства и МСП и не называет отдельного министра промышленности. Неофициальный список «Suminwa III» называет Trésor Lutala Mutiki; официальный указ о таком составе на Primature не найден.'
  industry.web = 'https://industrie.gouv.cd'
  industry.email = 'info@industrie.gouv.cd; secretariat@industrie.gouv.cd'
  industry.phone = '+243 829 446 270; +243 991 331 978'
  industry.addr = '2-й уровень, Immeuble du Gouvernement, Boulevard Triomphal, Kinshasa - Lingwala'
  industry.sources = [
    'https://industrie.gouv.cd/le-ministere/anciens-ministres/justin-kalumba-mwana-ngongo/',
    'https://acp.cd/business/forum-economique-rdc-italie-une-mission-preparatoire-effectuee-en-italie-par-une-delegation-congolaise/',
    'https://www.primature.gouv.cd/gouvernement/membres-gouvernement-2/',
  ]
  industry.reliability = 'смешан.'
  industry.role =
    'Промполитика, локализация, сборочные производства. Контакты - с официального сайта министерства. Действующий статус портфеля нужно сверять с указом о составе правительства.'
}

const cepo = orgs.find((o) => o.name.startsWith('CEP-O'))
if (cepo) {
  cepo.head = ''
  cepo.addr = '22007, Route de Matadi, Binza-Ozone, Kinshasa-Ngaliema'
  cepo.phone = '+243 978 254 141'
  cepo.email = 'cepo@cepordc.com'
  cepo.projects = ['cod-kinshasa-water']
}

const copemeco = orgs.find((o) => o.name.startsWith('COPEMECO'))
if (copemeco) copemeco.head = ''

const sctp = orgs.find((o) => o.name.startsWith('SCTP'))
if (sctp) {
  sctp.projects = ['cod-banana-port']
  sctp.head =
    'Martin Lukusa - ГД по прессе. 17.12.2026 Profondeur пишет о споре вокруг его статуса; подтверждённой замены в открытых источниках нет.'
}

writeFileSync(
  join(root, 'src/content/drcOrgs.ts'),
  `/**
 * Организации и компании для B2B-входа в ДР Конго.
 * Срез досье 17.12.2026; министр промышленности сверен 18.12.2026.
 * Пустые поля - в открытых источниках прямых данных нет.
 */
export type DrcOrg = {
  id: string
  bucket: 'inst' | 'comp'
  type: string
  name: string
  hs: string
  head: string
  web: string
  email: string
  phone: string
  addr: string
  role: string
  sources: string[]
  reliability: 'офиц.' | 'вторич.' | 'смешан.'
  projects: string[]
}

export const drcOrgs: DrcOrg[] = ${JSON.stringify(orgs, null, 2)}

export function orgsForHs(hs: string): DrcOrg[] {
  return drcOrgs.filter((o) => {
    if (o.hs === 'Все ниши' || o.hs.startsWith('Все ниши')) return true
    return o.hs.split(/[,;]/).some((part) => {
      const token = part.trim()
      return token === hs || token.startsWith(hs)
    })
  })
}

export function orgsForProject(projectId: string): DrcOrg[] {
  return drcOrgs.filter((o) => o.projects.includes(projectId))
}
`,
)

writeFileSync(
  join(root, 'src/content/drcVpk.ts'),
  `/** ВПК / ВТС для раздела РФ-ДРК. Срез 17.12.2026. */
export const drcVpk = ${JSON.stringify(
    vpk.map((item) => ({
      name: item.name,
      role: item.role,
      head: /не названо|^—$/.test(item.head || '') ? '' : item.head,
      web: item.site || '',
      email: item.email || '',
      phone: item.phone || '',
      note: item.note || '',
      sources: [item.src].filter(Boolean),
      reliability: reliability(item.st),
    })),
    null,
    2,
  )} as const
`,
)

writeFileSync(
  join(root, 'src/content/drcPortals.ts'),
  `/** Тендерные площадки ДР Конго. Срез 17.12.2026. */
export type DrcPortal = {
  id: string
  name: string
  url: string
  detail: string
}

export const drcPortals: DrcPortal[] = ${JSON.stringify(
    tend.map((item, i) => ({
      id: 'drc-portal-' + (i + 1),
      name: item.n,
      url: item.u,
      detail: item.w + (item.st === 'вторичн.' ? ' Вторичный агрегатор.' : ''),
    })),
    null,
    2,
  )}
`,
)

console.log('orgs', orgs.length, 'vpk', vpk.length, 'portals', tend.length)

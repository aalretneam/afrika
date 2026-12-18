/**
 * Организации для B2B-входа в Намибию. Срез 18.12.2026.
 * Пустые поля - в открытых источниках прямых данных нет.
 */
export type NamOrg = {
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

export const namOrgs: NamOrg[] = [
  {
    id: 'nam-nipdb',
    bucket: 'inst',
    type: 'Инвестиции',
    name: 'NIPDB - Namibia Investment Promotion and Development Board',
    hs: 'Все ниши',
    head: '',
    web: 'https://www.nipdb.com/',
    email: '',
    phone: '',
    addr: 'Виндхук',
    role: 'Первая точка контакта для инвестора. Сопровождение регистрации, виз и разрешений.',
    sources: ['https://www.nipdb.com/'],
    reliability: 'офиц.',
    projects: [],
  },
  {
    id: 'nam-namra',
    bucket: 'inst',
    type: 'Таможня',
    name: 'NamRA - Namibia Revenue Agency',
    hs: 'Все ниши',
    head: '',
    web: 'https://www.namra.org.na/',
    email: '',
    phone: '',
    addr: '',
    role: 'Таможенное оформление и НДС на импорт. Стандартная ставка НДС 15%.',
    sources: ['https://www.namra.org.na/tax-types/page/value-added-tax-vat-30120/'],
    reliability: 'офиц.',
    projects: [],
  },
  {
    id: 'nam-namwater',
    bucket: 'comp',
    type: 'Водоканал',
    name: 'NamWater',
    hs: '841370, 842121',
    head: '',
    web: 'https://www.namwater.com.na/',
    email: '',
    phone: '',
    addr: '',
    role: 'Национальный поставщик воды наливом. Заказчик насосов и водоочистки.',
    sources: ['https://www.namwater.com.na/'],
    reliability: 'офиц.',
    projects: [],
  },
  {
    id: 'nam-nampower',
    bucket: 'comp',
    type: 'Энергетика',
    name: 'NamPower',
    hs: '841370',
    head: 'Kahenge S. Haulofu - управляющий директор (заявление 29.09.2026)',
    web: 'https://www.nampower.com.na/',
    email: '',
    phone: '',
    addr: '',
    role: 'Генерация и передача. Собственная установленная мощность 563,5 МВт на 29.09.2026.',
    sources: ['https://www.nampower.com.na/About-Us'],
    reliability: 'офиц.',
    projects: ['nam-sores-gaib'],
  },
  {
    id: 'nam-namport',
    bucket: 'comp',
    type: 'Порт',
    name: 'Namport - Namibian Ports Authority',
    hs: 'Все ниши',
    head: '',
    web: 'https://www.namport.com.na/',
    email: '',
    phone: '',
    addr: 'No. 17 Rikumbi Kandanga Road, Walvis Bay',
    role: 'Оператор портов Уолфиш-Бей и Людериц. Заказчик причала 9.',
    sources: ['https://www.namport.com.na/procurement/813'],
    reliability: 'офиц.',
    projects: ['nam-walvis-berth9'],
  },
  {
    id: 'nam-headspring',
    bucket: 'comp',
    type: 'Уран',
    name: 'Headspring Investments',
    hs: 'Все ниши',
    head: '',
    web: '',
    email: '',
    phone: '',
    addr: 'Омахеке',
    role: 'Оператор проекта Wings. Добыча на дату среза не подтверждена.',
    sources: [
      'https://world-nuclear-news.org/articles/namibian-parliament-makes-uranium-exploration-recommendation',
    ],
    reliability: 'смешан.',
    projects: ['nam-wings-uranium'],
  },
]

export function orgsForHs(hs: string): NamOrg[] {
  return namOrgs.filter((o) => {
    if (o.hs === 'Все ниши' || o.hs.startsWith('Все ниши')) return true
    return o.hs.split(/[,;]/).some((part) => part.trim() === hs || part.trim().startsWith(hs))
  })
}

export function orgsForProject(projectId: string): NamOrg[] {
  return namOrgs.filter((o) => o.projects.includes(projectId))
}

import {
  ArrowLeft,
  ArrowUpRight,
  ArrowRight,
  Bell,
  BookOpen,
  ChartColumn,
  Files,
  Map,
  Scale,
  Users,
  Wheat,
  Banknote,
  Truck,
  ShieldCheck,
  Globe2,
  Zap,
  ExternalLink,
  FileText,
} from 'lucide-react'
import { countryPath } from '../account/Access'
import { AnalyticsRequest } from './AnalyticsRequest'
import { useLocale } from '../i18n/LocaleContext'
import { sources } from '../lib/zambiaMap'
import type { MapTab } from '../types'

const topics = [
  ['socio', 'tabSocio', Users, 'Население, ВВП, занятость', 'Population, GDP, employment'],
  ['trade', 'tabTrade', Globe2, 'Партнёры, экспорт и импорт', 'Partners, exports and imports'],
  ['energy', 'tabEnergy', Zap, 'Ресурсы, мощности и проекты', 'Resources, capacity and projects'],
  ['logistics', 'tabLogistics', Truck, 'Дороги, железнодорожные линии и порты', 'Roads, railways and ports'],
  ['agro', 'tabAgro', Wheat, 'Культуры, продовольствие и удобрения', 'Crops, food and fertilizers'],
  [
    'currency',
    'tabCurrency',
    Banknote,
    'Курс квачи и факторы его изменения',
    'Kwacha exchange rate and drivers',
  ],
  ['vts', 'tabVts', ShieldCheck, 'Оборонный бюджет и поставщики', 'Defence budget and suppliers'],
] as const
const documents = [
  [
    'onepager',
    'Краткая справка',
    'Country snapshot',
    'Главные показатели страны на одной странице',
    'Core indicators on one page',
  ],
  [
    'brief',
    'Экономика и риски',
    'Economy and risks',
    'Экономический профиль и ключевые риски',
    'Economic profile and key risks',
  ],
  [
    'dossier',
    'Медь и внешняя торговля',
    'Copper and foreign trade',
    'Структура экспорта и зависимость от меди',
    'Export structure and reliance on copper',
  ],
  [
    'market',
    'Ввоз товаров',
    'Importing goods',
    'Условия ввоза и подготовка поставки',
    'Import requirements and shipment planning',
  ],
  [
    'people',
    'Народ и обычаи',
    'People and customs',
    'Языки, традиции и деловой этикет',
    'Languages, traditions and business etiquette',
  ],
] as const
const sections = [
  ['map', Map, 'Карта', 'Map'],
  ['topics', ChartColumn, 'Показатели', 'Indicators'],
  ['reports', Files, 'Справки', 'Reports'],
  ['sources', BookOpen, 'Источники', 'Sources'],
] as const
export type Section = (typeof sections)[number][0]

export interface CountryProps {
  onBack: () => void
  watchBadge: string
  alertsOpen: boolean
  compareOpen: boolean
  onOpenTab: (tab: MapTab) => void
  onPrint: (mode: (typeof documents)[number][0]) => void
  onToggleAlerts: () => void
  onToggleCompare: () => void
}

export function ZambiaCountryMenu({
  section,
  onSection,
  ...props
}: CountryProps & { section: Section; onSection: (s: Section) => void }) {
  const { t, locale } = useLocale()
  const en = locale === 'en'
  const back = en ? 'Back to Africa' : 'К карте Африки'
  return (
    <>
      <div className="zm-heading">
        <button className="zm-return" aria-label={back} title={back} onClick={props.onBack}>
          <ArrowLeft size={19} />
        </button>
        <div className="zm-name">
          <h1>{en ? 'Zambia' : 'Замбия'}</h1>
          <span>ZMB</span>
        </div>
        <div className="zm-meta">
          {en ? 'Southern Africa' : 'Юг Африки'}
          <i />
          {en ? 'Capital — Lusaka' : 'Столица — Лусака'}
        </div>
        <div className="zm-actions">
          <button
            aria-pressed={props.alertsOpen}
            onClick={props.onToggleAlerts}
            aria-label={t('alertsOpen')}
            title={t('alertsOpen')}
          >
            <Bell size={17} />
            <span>
              {t('alertsOpen')}
              {props.watchBadge}
            </span>
          </button>
          <button
            aria-pressed={props.compareOpen}
            onClick={props.onToggleCompare}
            aria-label={t('compareOff')}
            title={t('compareOff')}
          >
            <Scale size={17} />
            <span>{en ? 'Compare' : 'Сравнить'}</span>
          </button>
          <a className="atlas-primary" href={countryPath('ZMB')}>
            {en ? 'Market opportunities' : 'Товарные ниши'} <ArrowUpRight size={17} />
          </a>
        </div>
      </div>
      <nav className="zm-tabs" aria-label={en ? 'Country sections' : 'Разделы страны'}>
        {sections.map(([key, Icon, ru, eng]) => (
          <button
            key={key}
            aria-current={key === section ? 'page' : undefined}
            onClick={() => onSection(key)}
          >
            <Icon size={17} />
            {en ? eng : ru}
            {key === 'reports' && <small>{documents.length}</small>}
          </button>
        ))}
      </nav>
      {section === 'topics' && (
        <div className="zm-grid">
          {topics.map(([id, label, Icon, ru, eng]) => (
            <button key={id} onClick={() => props.onOpenTab(id)}>
              <Icon />
              <strong>{t(label)}</strong>
              <span>{en ? eng : ru}</span>
              <ArrowRight size={18} />
            </button>
          ))}
        </div>
      )}
      {section === 'reports' && (
        <>
          <div className="zm-grid">
            {documents.map(([mode, ru, eng, summary, description]) => (
              <button key={mode} onClick={() => props.onPrint(mode)}>
                <FileText />
                <strong>{en ? eng : ru}</strong>
                <span>{en ? description : summary}</span>
                <ArrowRight size={18} />
              </button>
            ))}
            <div className="zm-order">
              <strong>{en ? 'Custom research' : 'Под вашу задачу'}</strong>
              <p>
                {en
                  ? 'Request a market, industry or product review.'
                  : 'Запросите анализ отрасли, товара или рынка Замбии.'}
              </p>
              <AnalyticsRequest
                prefillCountry={en ? 'Zambia' : 'Замбия'}
                label={en ? 'Request analysis' : 'Заказать аналитику'}
              />
            </div>
          </div>
          <p className="zm-print-note">
            {en
              ? 'Reports are in Russian. Open a report to print it or save it as a PDF.'
              : 'Откройте справку, чтобы распечатать её или сохранить в PDF.'}
          </p>
        </>
      )}
      {section === 'sources' && (
        <section className="zm-sources">
          <h2>{en ? 'Map data and limitations' : 'Данные карты и ограничения'}</h2>
          <p className="zm-precision">
            {en
              ? 'Country assignments follow each source. Some border locations fall up to 1 km from the corresponding side of the generalized boundary.'
              : 'Страна объекта указана по реестру. Из-за масштаба карты отдельные пограничные объекты отображаются до 1 км по другую сторону границы.'}
          </p>
          {sources.map(([ru, eng, ref, summary, description, url]) => (
            <article key={url + ru}>
              <h3>{en ? eng : ru}</h3>
              <div>
                <a href={url} target="_blank" rel="noreferrer">
                  {ref}
                  <ExternalLink size={14} />
                </a>
                <p>{en ? description : summary}</p>
              </div>
            </article>
          ))}
          <p>
            Global terrain data · GMTED2010, SRTM — U.S. Geological Survey. ETOPO1 — U.S. National Oceanic and
            Atmospheric Administration. Global Energy Observatory, Google, KTH, Enipedia, World Resources
            Institute, 2021 · CC BY 4.0. Contains modified Copernicus Sentinel data (2021) processed by ESA
            WorldCover consortium.
          </p>
        </section>
      )}
    </>
  )
}

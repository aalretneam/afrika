import { useEffect, useState } from 'react'
import { useLocale } from '../i18n/LocaleContext'

type MetaFile = {
  version: string
  lastUpdated: string
  countryCount: number
  changelogEventCount?: number
  baseUrl?: string
  endpoints: {
    path: string
    description: { ru: string; en: string }
  }[]
  methodologyUrl: string
  schemaNote: { ru: string; en: string }
  disclaimer: { ru: string; en: string }
}

const FALLBACK: MetaFile = {
  version: '0.7.0',
  lastUpdated: '2026-12-06',
  countryCount: 55,
  changelogEventCount: 18,
  baseUrl: 'https://arm.gorelikov.ae',
  endpoints: [
    {
      path: '/data/countries.json',
      description: {
        ru: 'Полный dump 55 профилей стран (CountryProfile).',
        en: 'Full dump of 55 country profiles (CountryProfile).',
      },
    },
    {
      path: '/data/changelog.json',
      description: {
        ru: 'Курируемая лента обновлений (energy / vts / risk).',
        en: 'Curated updates feed (energy / vts / risk).',
      },
    },
    {
      path: '/data/meta.json',
      description: {
        ru: 'Версия набора, lastUpdated, schema note, ссылки.',
        en: 'Dataset version, lastUpdated, schema note, links.',
      },
    },
  ],
  methodologyUrl: 'https://arm.gorelikov.ae/#api-data',
  schemaNote: {
    ru: 'Статический JSON dump из сборки Vite (public/data). Не REST API: нет auth, вебхуков и auto-refresh.',
    en: 'Static JSON dump from the Vite build (public/data). Not a REST API: no auth, webhooks, or auto-refresh.',
  },
  disclaimer: {
    ru: 'Только открытые источники. Не разведывательное заключение.',
    en: 'Open sources only. Not an intelligence product.',
  },
}

export function ApiDataSection() {
  const { t, locale } = useLocale()
  const [meta, setMeta] = useState<MetaFile>(FALLBACK)

  useEffect(() => {
    let cancelled = false
    fetch('/data/meta.json')
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((data: MetaFile) => {
        if (!cancelled && data?.endpoints) setMeta(data)
      })
      .catch(() => {
        /* keep fallback */
      })
    return () => {
      cancelled = true
    }
  }, [])

  const note = locale === 'en' ? meta.schemaNote.en : meta.schemaNote.ru
  const disclaimer = locale === 'en' ? meta.disclaimer.en : meta.disclaimer.ru
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : meta.baseUrl ?? 'https://arm.gorelikov.ae'

  return (
    <section id="api-data" className="api-data" aria-labelledby="api-data-title">
      <header className="api-data__head">
        <p className="eyebrow">{t('apiEyebrow')}</p>
        <h2 id="api-data-title">{t('apiTitle')}</h2>
        <p className="muted small">{t('apiLead')}</p>
      </header>

      <dl className="api-data__meta">
        <div>
          <dt>{t('apiVersion')}</dt>
          <dd>
            <code>{meta.version}</code>
          </dd>
        </div>
        <div>
          <dt>{t('apiLastUpdated')}</dt>
          <dd>
            <time dateTime={meta.lastUpdated}>{meta.lastUpdated}</time>
          </dd>
        </div>
        <div>
          <dt>{t('apiCountryCount')}</dt>
          <dd>{meta.countryCount}</dd>
        </div>
      </dl>

      <h3>{t('apiEndpoints')}</h3>
      <ul className="api-data__endpoints">
        {meta.endpoints.map((ep) => (
          <li key={ep.path}>
            <a href={ep.path} target="_blank" rel="noreferrer">
              <code>{ep.path}</code>
            </a>
            <span className="muted small">
              {locale === 'en' ? ep.description.en : ep.description.ru}
            </span>
            <code className="api-data__curl">
              curl -sS {origin}
              {ep.path} | head
            </code>
          </li>
        ))}
      </ul>

      <h3>{t('apiSchema')}</h3>
      <p className="api-data__note">{note}</p>

      <h3>{t('apiDisclaimer')}</h3>
      <p className="api-data__note">{disclaimer}</p>

      <p className="muted small">
        <a href={meta.methodologyUrl}>{t('apiMethodology')}</a>
      </p>
    </section>
  )
}

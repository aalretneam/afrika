import { sources } from '../data'
import { useLocale } from '../i18n/LocaleContext'
import {
  countryDisplayName,
  electricityMetric,
  exportRoleMetric,
  milexLabel,
  oilMetric,
  richnessScore,
  topSuppliersShort,
  tradeHighlight,
} from '../lib/metrics'
import { isEstablishedFact } from '../lib/claims'
import type { CountryProfile } from '../types'
import { SourceVersions } from './SourceVersions'
import { isTemplateCountry } from '../content/templateCountries'
import { DrcPassport } from './DrcPassport'
import { NamPassport } from './NamPassport'
import { TemplatePassport } from './TemplatePassport'
import { ZmbPassport } from './ZmbPassport'

interface Props {
  country: CountryProfile | null
  preview?: boolean
  onClosePreview?: () => void
  onPrint?: () => void
}

export function OnePager({
  country,
  preview = false,
  onClosePreview,
  onPrint,
}: Props) {
  const { locale, t } = useLocale()
  if (!country) return null
  if (country.iso3 === 'COD') {
    return (
      <div className={`one-pager${preview ? ' one-pager--preview' : ''}`} data-print-root>
        {preview ? (
          <div className="one-pager__toolbar no-print">
            <p className="muted small">ДР Конго. Печать или сохранение в PDF.</p>
            <div className="one-pager__toolbar-actions">
              <button type="button" className="btn" onClick={onPrint}>
                {t('printPdf')}
              </button>
              <button type="button" className="btn btn--ghost" onClick={onClosePreview}>
                {t('close')}
              </button>
            </div>
          </div>
        ) : null}
        <DrcPassport />
      </div>
    )
  }
  if (country.iso3 === 'NAM') {
    return (
      <div className={`one-pager${preview ? ' one-pager--preview' : ''}`} data-print-root>
        {preview ? (
          <div className="one-pager__toolbar no-print">
            <p className="muted small">Намибия. Печать или сохранение в PDF.</p>
            <div className="one-pager__toolbar-actions">
              <button type="button" className="btn" onClick={onPrint}>
                {t('printPdf')}
              </button>
              <button type="button" className="btn btn--ghost" onClick={onClosePreview}>
                {t('close')}
              </button>
            </div>
          </div>
        ) : null}
        <NamPassport />
      </div>
    )
  }
  if (isTemplateCountry(country.iso3)) {
    return (
      <div className={`one-pager${preview ? ' one-pager--preview' : ''}`} data-print-root>
        {preview ? (
          <div className="one-pager__toolbar no-print">
            <p className="muted small">{country.nameRu}. Печать или сохранение в PDF.</p>
            <div className="one-pager__toolbar-actions">
              <button type="button" className="btn" onClick={onPrint}>
                {t('printPdf')}
              </button>
              <button type="button" className="btn btn--ghost" onClick={onClosePreview}>
                {t('close')}
              </button>
            </div>
          </div>
        ) : null}
        <TemplatePassport country={country} />
      </div>
    )
  }
  if (country.iso3 === 'ZMB') {
    return (
      <div className={`one-pager${preview ? ' one-pager--preview' : ''}`} data-print-root>
        {preview ? (
          <div className="one-pager__toolbar no-print">
            <p className="muted small">Замбия. Печать или сохранение в PDF.</p>
            <div className="one-pager__toolbar-actions">
              <button type="button" className="btn" onClick={onPrint}>
                {t('printPdf')}
              </button>
              <button type="button" className="btn btn--ghost" onClick={onClosePreview}>
                {t('close')}
              </button>
            </div>
          </div>
        ) : null}
        <ZmbPassport />
      </div>
    )
  }

  const energy = country.energy
  const zambia = country.iso3 === 'ZMB'
  const asOf = latestAsOf(country) || sources.updated || '2024–2026'
  const srcList = [
    ...(energy?.sources ?? []),
    ...(country.sources ?? []),
  ].filter(Boolean)
  const uniqSrc = [
    ...new Set(zambia ? srcList.map(publisherName) : srcList),
  ].slice(0, 10)
  const display = countryDisplayName(country, locale)
  const tradeLead = country.economy.find((item) => item.label === 'Профиль')?.value

  return (
    <div
      className={`one-pager${preview ? ' one-pager--preview' : ''}`}
      data-print-root
    >
      {preview ? (
        <div className="one-pager__toolbar no-print">
          <p className="muted small">
            {zambia
              ? 'Замбия. Сохраните как PDF через диалог печати браузера.'
              : t('onePagerToolbar').replace('{name}', display)}
          </p>
          <div className="one-pager__toolbar-actions">
            <button type="button" className="btn" onClick={onPrint}>
              {t('printPdf')}
            </button>
            <button
              type="button"
              className="btn btn--ghost"
              onClick={onClosePreview}
            >
              {t('close')}
            </button>
          </div>
        </div>
      ) : null}

      <article className="one-pager__sheet">
        <header className="one-pager__header">
          {zambia ? (
            <>
              <p className="eyebrow">Замбия · 2024</p>
              <h1>Замбия: торговля, электроэнергия и коридоры</h1>
              {tradeLead ? <p>{tradeLead}</p> : null}
              {energy?.summary ? <p>{energy.summary}</p> : null}
              {country.logistics?.summary ? <p>{country.logistics.summary}</p> : null}
            </>
          ) : (
            <>
              <p className="eyebrow">{t('onePagerEyebrow')}</p>
              <h1>{display}</h1>
              <p className="one-pager__en">
                {country.nameEn} · {country.iso3} · {t('richness')}{' '}
                {richnessScore(country)} ({country.dataLevel})
              </p>
              <p className="one-pager__asof">
                {t('asOf')}: {asOf}
              </p>
              {locale === 'en' ? (
                <p className="muted small">{t('dataRuNote')}</p>
              ) : null}
            </>
          )}
        </header>

        {zambia ? null : (
          <section>
            <h2>{t('briefly')}</h2>
            <p>{country.summary}</p>
          </section>
        )}

        <div className="one-pager__grid">
          <section>
            <h2>{t('trade')}</h2>
            <dl>
              <div>
                <dt>{t('exportPartners')}</dt>
                <dd>{zambia ? country.summary : tradeHighlight(country, locale)}</dd>
              </div>
              {(country.economy ?? [])
                .filter((e) => !(zambia && e.value.includes('→')))
                .filter((e) => !(zambia && e.label === 'Профиль'))
                .slice(0, 2)
                .map((e, i) => (
                <div key={i}>
                  <dt>
                    {e.label}
                    {e.asOf || e.year ? ` (${e.asOf || e.year})` : ''}
                  </dt>
                  <dd>{e.value}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section>
            <h2>{t('energy')}</h2>
            <dl>
              <div>
                <dt>{t('oil')}</dt>
                <dd>{oilMetric(country, locale)}</dd>
              </div>
              <div>
                <dt>{t('power')}</dt>
                <dd>
                  {zambia
                    ? energy?.electricity || electricityMetric(country, locale)
                    : electricityMetric(country, locale)}
                </dd>
              </div>
              <div>
                <dt>{t('exportFuel')}</dt>
                <dd>
                  {zambia
                    ? energy?.exportShare || exportRoleMetric(country, locale)
                    : exportRoleMetric(country, locale)}
                </dd>
              </div>
              {energy?.summary && !zambia ? (
                <div>
                  <dt>{t('overview')}</dt>
                  <dd>{clip(energy.summary, 280)}</dd>
                </div>
              ) : null}
            </dl>
          </section>

          <section>
            <h2>{t('vts')}</h2>
            <dl>
              <div>
                <dt>Milex</dt>
                <dd>
                  {zambia ? milexWithoutCode(milexLabel(country, locale)) : milexLabel(country, locale)}
                  <SourceVersions territory={country.iso3} indicator="milex" />
                </dd>
              </div>
              <div>
                <dt>{t('suppliers')}</dt>
                <dd>{topSuppliersShort(country, 3, locale)}</dd>
              </div>
              {(country.redFlags?.length ?? 0) > 0 ? (
                <div>
                  <dt>{t('redFlags')}</dt>
                  <dd>{country.redFlags!.slice(0, 3).join(' · ')}</dd>
                </div>
              ) : null}
            </dl>
          </section>
        </div>

        {(country.interestingFacts ?? []).filter(isEstablishedFact).length > 0 ? (
          <section>
            <h2>{t('factsShort')}</h2>
            <ul>
              {(country.interestingFacts ?? [])
                .filter(isEstablishedFact)
                .slice(0, 4)
                .map((f, i) => (
                  <li key={i}>
                    <strong>{f.label}:</strong> {f.value}
                    {f.asOf || f.year ? ` (${f.asOf || f.year})` : ''}
                  </li>
                ))}
            </ul>
          </section>
        ) : null}

        <section>
          <h2>{t('sources')}</h2>
          <p className="one-pager__sources">
            {uniqSrc.length ? uniqSrc.join(' · ') : t('sourcesFallback')}
          </p>
          {zambia ? null : <p className="one-pager__disclaimer">{sources.disclaimer}</p>}
        </section>
      </article>
    </div>
  )
}

function milexWithoutCode(label: string): string {
  const year = label.match(/\((20\d{2})\)/)
  const head = label.split(' · ')[0]
  return year ? `${head} (${year[1]})` : head
}

function publisherName(source: string): string {
  if (/world bank|^https:\/\/data\.worldbank\.org/i.test(source)) return 'Всемирный банк'
  if (/ilostat\.ilo\.org/i.test(source)) return 'МОТ'
  if (/undp\.org/i.test(source)) return 'ПРООН'
  if (/^SIPRI via WDI$/i.test(source)) return 'SIPRI'
  if (/^FAO\/WDI/i.test(source)) return 'FAO'
  return source
}

function clip(s: string, n: number): string {
  return s.length > n ? `${s.slice(0, n - 1)}…` : s
}

function latestAsOf(c: CountryProfile): string | null {
  const years = (c.defenseBudget ?? [])
    .filter((b) => b.usdMillion != null)
    .map((b) => String(b.asOf ?? b.year))
  const energyAsOf = (c.energy?.facts ?? [])
    .map((f) => f.asOf || f.year)
    .filter(Boolean) as string[]
  const all = [...years, ...energyAsOf]
  return all[0] ?? null
}

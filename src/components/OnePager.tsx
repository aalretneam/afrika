import { sources } from '../data'
import {
  electricityMetric,
  exportRoleMetric,
  milexLabel,
  oilMetric,
  richnessScore,
  topSuppliersShort,
  tradeHighlight,
} from '../lib/metrics'
import type { CountryProfile } from '../types'

interface Props {
  country: CountryProfile | null
  /** экранный предпросмотр перед печатью */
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
  if (!country) return null

  const energy = country.energy
  const asOf =
    latestAsOf(country) || sources.updated || '2024–2026'
  const srcList = [
    ...(energy?.sources ?? []),
    ...(country.sources ?? []),
  ].filter(Boolean)
  const uniqSrc = [...new Set(srcList)].slice(0, 10)

  return (
    <div
      className={`one-pager${preview ? ' one-pager--preview' : ''}`}
      data-print-root
    >
      {preview ? (
        <div className="one-pager__toolbar no-print">
          <p className="muted small">
            One-pager · {country.nameRu}. Сохраните как PDF через диалог печати
            браузера.
          </p>
          <div className="one-pager__toolbar-actions">
            <button type="button" className="btn" onClick={onPrint}>
              Печать / PDF
            </button>
            <button
              type="button"
              className="btn btn--ghost"
              onClick={onClosePreview}
            >
              Закрыть
            </button>
          </div>
        </div>
      ) : null}

      <article className="one-pager__sheet">
        <header className="one-pager__header">
          <p className="eyebrow">Африка · one-pager · открытые источники</p>
          <h1>{country.nameRu}</h1>
          <p className="one-pager__en">
            {country.nameEn} · {country.iso3} · насыщенность {richnessScore(country)}{' '}
            ({country.dataLevel})
          </p>
          <p className="one-pager__asof">Срез / asOf: {asOf}</p>
        </header>

        <section>
          <h2>Кратко</h2>
          <p>{country.summary}</p>
        </section>

        <div className="one-pager__grid">
          <section>
            <h2>Торговля</h2>
            <dl>
              <div>
                <dt>Экспорт / партнёры</dt>
                <dd>{tradeHighlight(country)}</dd>
              </div>
              {(country.economy ?? []).slice(0, 2).map((e, i) => (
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
            <h2>Энергетика</h2>
            <dl>
              <div>
                <dt>Нефть</dt>
                <dd>{oilMetric(country)}</dd>
              </div>
              <div>
                <dt>Электроэнергия</dt>
                <dd>{electricityMetric(country)}</dd>
              </div>
              <div>
                <dt>Экспорт / топливо</dt>
                <dd>{exportRoleMetric(country)}</dd>
              </div>
              {energy?.summary ? (
                <div>
                  <dt>Обзор</dt>
                  <dd>{clip(energy.summary, 280)}</dd>
                </div>
              ) : null}
            </dl>
          </section>

          <section>
            <h2>ВТС</h2>
            <dl>
              <div>
                <dt>Milex</dt>
                <dd>{milexLabel(country)}</dd>
              </div>
              <div>
                <dt>Поставщики</dt>
                <dd>{topSuppliersShort(country)}</dd>
              </div>
              {(country.redFlags?.length ?? 0) > 0 ? (
                <div>
                  <dt>Red flags</dt>
                  <dd>{country.redFlags!.slice(0, 3).join(' · ')}</dd>
                </div>
              ) : null}
            </dl>
          </section>
        </div>

        {(country.interestingFacts?.length ?? 0) > 0 ? (
          <section>
            <h2>Факты</h2>
            <ul>
              {country.interestingFacts!.slice(0, 4).map((f, i) => (
                <li key={i}>
                  <strong>{f.label}:</strong> {f.value}
                  {f.asOf || f.year ? ` (${f.asOf || f.year})` : ''}
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <section>
          <h2>Источники</h2>
          <p className="one-pager__sources">
            {uniqSrc.length ? uniqSrc.join(' · ') : 'см. sources.json приложения'}
          </p>
          <p className="one-pager__disclaimer">{sources.disclaimer}</p>
        </section>
      </article>
    </div>
  )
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

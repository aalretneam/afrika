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
import {
  observationYear,
  visualizeLeftoverFacts,
  type OffChartVisual,
} from '../lib/offChartMetrics'
import type {
  CountryProfile,
  EconomyFact,
  FxFactorKind,
  MetricSeries,
} from '../types'
import { isEstablishedFact, lacksCheckDate } from '../lib/claims'
import { defenseAmount, defenseYearLabel } from '../lib/milex'
import {
  readCommodityChart,
  readDefense,
  readPartnerBars,
  readPartnerRank,
  readPartnerSlice,
  readSeries,
} from '../lib/observations'
import { BarChart, LineChart } from './Charts'
import { SourceVersions } from './SourceVersions'
import { DecisionMakersList } from './DecisionMakersList'

const FX_KIND_KEY: Record<FxFactorKind, 'fxKindCommodity' | 'fxKindInflation' | 'fxKindReserves' | 'fxKindControls' | 'fxKindRegime'> = {
  commodity: 'fxKindCommodity',
  inflation: 'fxKindInflation',
  reserves: 'fxKindReserves',
  capital_controls: 'fxKindControls',
  regime: 'fxKindRegime',
}

interface Props {
  country: CountryProfile | null
  preview?: boolean
  onClosePreview?: () => void
  onPrint?: () => void
}

function factAsOf(e: EconomyFact): string | undefined {
  return e.asOf || e.year
}

/** Факты, которые уже видны на графиках справки — не дублируем числами. */
function chartedSeriesIds(socio: CountryProfile['socioeconomics']): Set<string> {
  const shown = new Set<string>()
  const ids = ['gdpUsd', 'population', 'milex', 'electricity', 'hdi']
  for (const id of ids) {
    const s = (socio?.series ?? []).find((x) => x.id === id)
    if (s && (s.points?.length ?? 0) >= 2) shown.add(id)
  }
  return shown
}

const SERIES_FACT_MATCH: Record<string, (label: string) => boolean> = {
  gdpUsd: (l) => /ВВП \(текущие USD\)/i.test(l) || /^Nominal GDP/i.test(l),
  population: (l) => /^Население$/i.test(l) || /^Population$/i.test(l),
  milex: (l) => /Военные расходы|Military expenditure|Milex/i.test(l),
  electricity: (l) => /Доступ к электроэнергии|Electricity access/i.test(l),
  hdi: (l) => /\bHDI\b/i.test(l),
}

function isChartedSocioFact(
  label: string,
  charted: Set<string>,
): boolean {
  for (const id of charted) {
    const match = SERIES_FACT_MATCH[id]
    if (match?.(label)) return true
  }
  return false
}

/** Economy/trade facts, дублирующие partner/commodity бары или GDP/pop ряды. */
function isChartedEconomyFact(
  label: string,
  hasPartnerBars: boolean,
  hasCommodityBars: boolean,
  charted: Set<string>,
): boolean {
  if (isChartedSocioFact(label, charted)) return true
  if (
    charted.has('gdpUsd') &&
    (/^Номинальный ВВП$/i.test(label) || /ВВП \(текущие USD\)/i.test(label))
  ) {
    return true
  }
  if (hasCommodityBars) {
    if (
      /Топливо в товарном (экспорте|импорте)/i.test(label) ||
      /Продовольствие в товарном (экспорте|импорте)/i.test(label) ||
      /Руды и металлы в товарном/i.test(label)
    ) {
      return true
    }
  }
  if (hasPartnerBars && /доля.*партн|partner share/i.test(label)) return true
  return false
}

function OffChartSection({
  heading,
  visual,
  block,
}: {
  heading?: string
  visual: OffChartVisual
  block: string
}) {
  const hasCharts = visual.lines.length > 0 || visual.bars.length > 0
  if (!hasCharts && visual.notes.length === 0) return null
  return (
    <>
      {heading ? <h3>{heading}</h3> : null}
      {hasCharts ? (
        <div className="detailed-brief__charts" data-offchart={block}>
          {visual.lines.map((s) => (
            <LineChart key={s.id} series={s} />
          ))}
          {visual.bars.map((g) => (
            <BarChart
              key={g.id}
              title={g.title}
              bars={g.bars}
              asOf={g.asOf}
              note={g.note}
              sourceUrl={g.sourceUrl}
              scale={g.scale}
            />
          ))}
        </div>
      ) : null}
      {visual.notes.length > 0 ? (
        <ul className="detailed-brief__narrative">
          {visual.notes.map((n, i) => (
            <li key={`${block}-note-${i}`}>
              <strong>
                {n.label}
                {n.asOf ? ` (${n.asOf})` : ''}:
              </strong>{' '}
              {n.value}
            </li>
          ))}
        </ul>
      ) : null}
    </>
  )
}

export function DetailedBrief({
  country,
  preview = false,
  onClosePreview,
  onPrint,
}: Props) {
  const { locale, t } = useLocale()
  if (!country) return null

  const energy = country.energy
  const agro = country.agriculture
  const logistics = country.logistics
  const socio = country.socioeconomics
  const currency = country.currency
  const display = countryDisplayName(country, locale)
  const asOf = latestAsOf(country) || sources.updated || '2024–2026'
  const srcList = [
    ...(socio?.sources ?? []),
    ...(energy?.sources ?? []),
    ...(agro?.sources ?? []),
    ...(logistics?.sources ?? []),
    ...(currency?.sources ?? []),
    ...(country.sources ?? []),
  ].filter(Boolean)
  const fxChartIds = new Set(
    (currency?.series ?? [])
      .filter((s) => (s.points?.length ?? 0) >= 2)
      .map((s) => s.id),
  )
  const currencyFacts = (currency?.facts ?? []).filter((f) => {
    if (fxChartIds.has('fxUsd') && /LCU за 1 USD|Изменение к USD/i.test(f.label)) {
      return false
    }
    return true
  })
  const uniqSrc = [...new Set(srcList)]
  const seriesById = (id: string): MetricSeries | undefined => readSeries(country, id)
  const defense = readDefense(country)
  const partnerBars = readPartnerBars(country, 'export')
  const partnerSlice = readPartnerSlice(country, 'export')
  const commodity = readCommodityChart(country)

  const charted = chartedSeriesIds(socio)
  const hasPartnerBars = partnerBars.length > 0
  const hasCommodityBars = (commodity?.bars.length ?? 0) > 0

  const socioFacts = (socio?.facts ?? []).filter(
    (f) => !isChartedSocioFact(f.label, charted),
  )
  const economyFacts = (country.economy ?? []).filter(
    (f) =>
      !isChartedEconomyFact(
        f.label,
        hasPartnerBars,
        hasCommodityBars,
        charted,
      ),
  )

  const inflationFact =
    (currency?.facts ?? []).find((f) => /Инфляция CPI/i.test(f.label)) ?? null
  const offSocio = visualizeLeftoverFacts({
    territory: country.iso3,
    facts: socioFacts,
    series: (socio?.series ?? []).map((s) => readSeries(country, s.id) ?? s),
    excludeSeriesIds: charted,
    appendInflation: inflationFact,
    snapshotTitle: t('briefSnapshotChart'),
    levelTitle: t('briefLevelChart'),
  })
  const inflationLine = offSocio.lines.find((s) => s.id === 'inflation')
  const currencyFactsForCharts = currencyFacts.filter((f) => {
    if (!/Инфляция CPI/i.test(f.label)) return true
    if (!inflationLine) return true
    const y = observationYear(f.asOf || f.year)
    if (y == null) return false
    return !inflationLine.points.some((p) => p.year === y)
  })
  const offCurrency = visualizeLeftoverFacts({
    territory: country.iso3,
    facts: currencyFactsForCharts,
    excludeSeriesIds: fxChartIds,
    snapshotTitle: t('briefSnapshotChart'),
    levelTitle: t('briefLevelChart'),
  })

  return (
    <div
      className={`one-pager detailed-brief${preview ? ' one-pager--preview' : ''}`}
      data-print-root
    >
      {preview ? (
        <div className="one-pager__toolbar no-print">
          <p className="muted small">
            {t('detailedBriefToolbar').replace('{name}', display)}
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

      <article className="one-pager__sheet detailed-brief__sheet">
        <header className="one-pager__header">
          <p className="eyebrow">{t('detailedBriefEyebrow')}</p>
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
          <nav className="detailed-brief__toc" aria-label={t('briefToc')}>
            <a href="#brief-socio">{t('socio')}</a>
            <a href="#brief-trade">{t('trade')}</a>
            <a href="#brief-energy">{t('energy')}</a>
            <a href="#brief-agro">{t('tabAgro')}</a>
            <a href="#brief-logistics">{t('tabLogistics')}</a>
            <a href="#brief-currency">{t('tabCurrency')}</a>
            <a href="#brief-vts">{t('vts')}</a>
            <a href="#brief-sources">{t('sources')}</a>
          </nav>
        </header>

        <section className="detailed-brief__block" id="brief-summary">
          <h2>{t('briefly')}</h2>
          <p>{country.summary}</p>
        </section>

        <section className="detailed-brief__block" id="brief-socio">
          <h2>{t('socio')}</h2>
          <p>{socio?.summary ?? t('noData')}</p>
          {socio?.note ? (
            <p className="muted small">
              {t('caveat')}: {socio.note}
            </p>
          ) : null}
          <div className="detailed-brief__charts">
            {seriesById('gdpUsd') ? (
              <LineChart series={seriesById('gdpUsd')!} />
            ) : null}
            {seriesById('population') ? (
              <LineChart series={seriesById('population')!} />
            ) : null}
            {hasPartnerBars ? (
              <BarChart
                title={t('socioPartnersChart')}
                bars={partnerBars}
                asOf={partnerSlice.year}
                note={partnerSlice.release}
                sourceUrl={partnerSlice.sourceUrl}
              />
            ) : null}
            {commodity && hasCommodityBars ? (
              <BarChart
                title={t('socioCommodityChart')}
                bars={commodity.bars}
                asOf={commodity.asOf}
                note={commodity.note}
                sourceUrl={commodity.sourceUrl}
              />
            ) : null}
            {seriesById('milex') ? (
              <LineChart series={seriesById('milex')!} />
            ) : null}
            {seriesById('electricity') ? (
              <LineChart series={seriesById('electricity')!} />
            ) : null}
            {seriesById('hdi') ? (
              <LineChart series={seriesById('hdi')!} />
            ) : null}
          </div>
          <OffChartSection visual={offSocio} block="socio" />
          <h3>{t('decisionMakersSocio')}</h3>
          <DecisionMakersList makers={socio?.decisionMakers} />
        </section>

        <section className="detailed-brief__block" id="brief-trade">
          <h2>{t('trade')}</h2>
          <dl className="detailed-brief__facts">
            <div>
              <dt>{t('exportPartners')}</dt>
              <dd>{tradeHighlight(country, locale)}</dd>
            </div>
            {economyFacts.map((e, i) => (
              <div key={`econ-${i}`}>
                <dt>
                  {e.label}
                  {factAsOf(e) ? ` (${factAsOf(e)})` : ''}
                </dt>
                <dd>
                  {e.value}
                  {e.note ? ` — ${e.note}` : ''}
                  {e.sourceUrl ? ` · ${e.sourceUrl}` : ''}
                </dd>
              </div>
            ))}
          </dl>
          <ul className="detailed-brief__narrative">
            {(country.trade ?? []).map((row, i) => (
              <li key={`tr-${i}`}>
                <strong>
                  {row.role === 'export' ? t('export') : t('import')}
                </strong>
                {row.asOf || row.year ? ` · ${row.asOf || row.year}` : ''}:{' '}
                {row.partners}
                {row.goods ? ` · ${t('goods')}: ${row.goods}` : ''}
                {/* Доли партнёров — на бар-чарте; здесь только оговорки/источник */}
                {!hasPartnerBars && (row.partnerShares?.length ?? 0) > 0
                  ? ` · ${t('partnerShares')}: ${readPartnerRank(country, row.role)
                      .map((s) => {
                        const who = s.iso3 ? `${s.name} (${s.iso3})` : s.name
                        return s.pct != null ? `${who} ${s.pct.toFixed(1)}%` : who
                      })
                      .join('; ')}`
                  : ''}
                {row.sourceUrl ? ` · ${row.sourceUrl}` : ''}
                {row.note ? ` · ${t('caveat')}: ${row.note}` : ''}
              </li>
            ))}
          </ul>
          <h3>{t('decisionMakersTrade')}</h3>
          <DecisionMakersList makers={country.tradeDecisionMakers} />
        </section>

        <section className="detailed-brief__block" id="brief-energy">
          <h2>{t('energy')}</h2>
          <p>{energy?.summary ?? t('noData')}</p>
          <dl className="detailed-brief__facts">
            <div>
              <dt>{t('oil')}</dt>
              <dd>{oilMetric(country, locale)}</dd>
            </div>
            <div>
              <dt>{t('gasProduction')}</dt>
              <dd>{energy?.gasProduction ?? t('noData')}</dd>
            </div>
            <div>
              <dt>{t('power')}</dt>
              <dd>{electricityMetric(country, locale)}</dd>
            </div>
            <div>
              <dt>{t('exportFuel')}</dt>
              <dd>{exportRoleMetric(country, locale)}</dd>
            </div>
            <div>
              <dt>{t('minerals')}</dt>
              <dd>{energy?.minerals ?? t('noData')}</dd>
            </div>
            <div>
              <dt>{t('infrastructure')}</dt>
              <dd>{energy?.infrastructure ?? t('noData')}</dd>
            </div>
          </dl>
          {(energy?.facts?.length ?? 0) > 0 ? (
            <ul className="detailed-brief__narrative">
              {energy!.facts.map((f, i) => (
                <li key={`ef-${i}`}>
                  <strong>{f.label}:</strong> {f.value}
                  {factAsOf(f) ? ` (${factAsOf(f)})` : ''}
                  {f.sourceUrl ? ` · ${f.sourceUrl}` : ''}
                </li>
              ))}
            </ul>
          ) : null}
          {(energy?.keyProjects?.length ?? 0) > 0 ? (
            <>
              <h3>{t('keyProjects')}</h3>
              <ul className="detailed-brief__narrative">
                {energy!.keyProjects.map((p, i) => (
                  <li key={`ep-${i}`}>
                    <strong>{p.name}</strong> — {p.status}
                    {p.note ? ` · ${p.note}` : ''}
                    {p.sourceUrl ? ` · ${p.sourceUrl}` : ''}
                    {lacksCheckDate(p) ? ` · ${t('notEstablished')}` : ''}
                  </li>
                ))}
              </ul>
            </>
          ) : null}
          <h3>{t('energyDms')}</h3>
          <DecisionMakersList makers={energy?.decisionMakers} />
        </section>

        <section className="detailed-brief__block" id="brief-agro">
          <h2>{t('tabAgro')}</h2>
          <p>{agro?.summary ?? t('noData')}</p>
          <dl className="detailed-brief__facts">
            <div>
              <dt>{t('agroCrops')}</dt>
              <dd>{agro?.crops ?? t('noData')}</dd>
            </div>
            <div>
              <dt>{t('agroFoodExport')}</dt>
              <dd>{agro?.foodExport ?? t('noData')}</dd>
            </div>
            <div>
              <dt>{t('agroFoodImport')}</dt>
              <dd>{agro?.foodImport ?? t('noData')}</dd>
            </div>
            <div>
              <dt>{t('agroFertilizers')}</dt>
              <dd>{agro?.fertilizers ?? t('noData')}</dd>
            </div>
            <div>
              <dt>{t('agroRisks')}</dt>
              <dd>{agro?.risks ?? t('noData')}</dd>
            </div>
          </dl>
          {(agro?.facts?.length ?? 0) > 0 ? (
            <ul className="detailed-brief__narrative">
              {agro!.facts.map((f, i) => (
                <li key={`af-${i}`}>
                  <strong>{f.label}:</strong> {f.value}
                  {factAsOf(f) ? ` (${factAsOf(f)})` : ''}
                  {f.sourceUrl ? ` · ${f.sourceUrl}` : ''}
                </li>
              ))}
            </ul>
          ) : null}
          <h3>{t('decisionMakersAgro')}</h3>
          <DecisionMakersList makers={agro?.decisionMakers} />
        </section>

        <section className="detailed-brief__block" id="brief-logistics">
          <h2>{t('tabLogistics')}</h2>
          <p>{logistics?.summary ?? t('noData')}</p>
          <h3>{t('logisticsPorts')}</h3>
          <ul className="detailed-brief__narrative">
            {(logistics?.ports ?? []).map((n, i) => (
              <li key={`lp-${i}`}>
                <strong>{n.name}</strong>
                {n.note ? ` — ${n.note}` : ''}
                {n.sourceUrl ? ` · ${n.sourceUrl}` : ''}
              </li>
            ))}
          </ul>
          <h3>{t('logisticsCorridors')}</h3>
          <ul className="detailed-brief__narrative">
            {(logistics?.corridors ?? []).map((n, i) => (
              <li key={`lc-${i}`}>
                <strong>{n.name}</strong>
                {n.note ? ` — ${n.note}` : ''}
              </li>
            ))}
          </ul>
          <h3>{t('logisticsRail')}</h3>
          <ul className="detailed-brief__narrative">
            {(logistics?.rail ?? []).map((n, i) => (
              <li key={`lr-${i}`}>
                <strong>{n.name}</strong>
                {n.note ? ` — ${n.note}` : ''}
              </li>
            ))}
          </ul>
          <h3>{t('logisticsBottlenecks')}</h3>
          <ul className="detailed-brief__narrative">
            {(logistics?.bottlenecks ?? []).map((b, i) => (
              <li key={`lb-${i}`}>{b}</li>
            ))}
          </ul>
          <p>
            <strong>{t('logisticsMiningOil')}:</strong>{' '}
            {logistics?.miningOilLink ?? t('noData')}
          </p>
          {(logistics?.facts?.length ?? 0) > 0 ? (
            <ul className="detailed-brief__narrative">
              {logistics!.facts.map((f, i) => (
                <li key={`lf-${i}`}>
                  <strong>{f.label}:</strong> {f.value}
                  {factAsOf(f) ? ` (${factAsOf(f)})` : ''}
                  {f.sourceUrl ? ` · ${f.sourceUrl}` : ''}
                </li>
              ))}
            </ul>
          ) : null}
          <h3>{t('decisionMakersLogistics')}</h3>
          <DecisionMakersList makers={logistics?.decisionMakers} />
        </section>

        <section className="detailed-brief__block" id="brief-currency">
          <h2>{t('tabCurrency')}</h2>
          <p>{currency?.summary ?? t('noData')}</p>
          {currency?.note ? (
            <p className="muted small">
              {t('caveat')}: {currency.note}
            </p>
          ) : null}
          {(currency?.series?.length ?? 0) > 0 ? (
            <div className="detailed-brief__charts">
              {currency!.series.map((s) => (
                <LineChart key={s.id} series={readSeries(country, s.id) ?? s} />
              ))}
            </div>
          ) : (
            <p className="muted">
              {currency?.seriesGap ?? t('currencyGap')}
            </p>
          )}
          <OffChartSection
            heading={t('briefOtherMetrics')}
            visual={offCurrency}
            block="currency"
          />
          <h3>{t('currencyFactors')}</h3>
          {(currency?.factors?.length ?? 0) > 0 ? (
            <ul className="detailed-brief__narrative">
              {currency!.factors.map((f, i) => (
                <li key={`fxk-${i}`}>
                  <strong>{t(FX_KIND_KEY[f.kind])}</strong>
                  {f.years ? ` · ${f.years}` : ''}: {f.text}
                  {f.sourceUrl ? ` · ${f.sourceUrl}` : ''}
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted small">{t('noData')}</p>
          )}
          <h3>{t('decisionMakersCurrency')}</h3>
          <DecisionMakersList makers={currency?.decisionMakers} />
        </section>

        <section className="detailed-brief__block" id="brief-vts">
          <h2>{t('vts')}</h2>
          <dl className="detailed-brief__facts">
            <div>
              <dt>Milex</dt>
              <dd>
                {milexLabel(country, locale)}
                {defense.length ? (
                  <ul className="detailed-brief__narrative">
                    {defense.map((b) => (
                      <li key={`${b.year}-${b.observationYear ?? ''}`}>
                        {defenseYearLabel(b)}: {defenseAmount(b, locale)}
                        {b.note ? ` — ${b.note}` : ''}
                      </li>
                    ))}
                  </ul>
                ) : null}
                <SourceVersions territory={country.iso3} indicator="milex" />
              </dd>
            </div>
            <div>
              <dt>{t('suppliers')}</dt>
              <dd>{topSuppliersShort(country, 5, locale)}</dd>
            </div>
          </dl>
          {(country.redFlags?.length ?? 0) > 0 ? (
            <>
              <h3>{t('redFlags')}</h3>
              <ul className="detailed-brief__narrative">
                {country.redFlags!.map((f, i) => (
                  <li key={`rf-${i}`}>{f}</li>
                ))}
              </ul>
            </>
          ) : null}
          <h3>{t('decisionMakersVts')}</h3>
          <DecisionMakersList makers={country.decisionMakers} />
        </section>

        {(country.interestingFacts ?? []).some(isEstablishedFact) ? (
          <section className="detailed-brief__block" id="brief-facts">
            <h2>{t('facts')}</h2>
            <ul className="detailed-brief__narrative">
              {(country.interestingFacts ?? []).filter(isEstablishedFact).map((f, i) => (
                <li key={`if-${i}`}>
                  <strong>{f.label}:</strong> {f.value}
                  {factAsOf(f) ? ` (${factAsOf(f)})` : ''}
                  {f.sourceUrl ? ` · ${f.sourceUrl}` : ''}
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {(country.caveats?.length ?? 0) > 0 ? (
          <section className="detailed-brief__block" id="brief-caveats">
            <h2>{t('caveats')}</h2>
            <ul className="detailed-brief__narrative">
              {country.caveats!.map((c, i) => (
                <li key={`cv-${i}`}>{c}</li>
              ))}
            </ul>
          </section>
        ) : null}

        <section className="detailed-brief__block" id="brief-sources">
          <h2>{t('sources')}</h2>
          <p className="one-pager__sources">
            {uniqSrc.length ? uniqSrc.join(' · ') : t('sourcesFallback')}
          </p>
          <p className="one-pager__disclaimer">{sources.disclaimer}</p>
        </section>
      </article>
    </div>
  )
}

function latestAsOf(c: CountryProfile): string | null {
  const years = (c.defenseBudget ?? [])
    .filter((b) => b.usdMillion != null)
    .map((b) => String(b.asOf ?? b.year))
  const energyAsOf = (c.energy?.facts ?? [])
    .map((f) => f.asOf || f.year)
    .filter(Boolean) as string[]
  const agroAsOf = (c.agriculture?.facts ?? [])
    .map((f) => f.asOf || f.year)
    .filter(Boolean) as string[]
  const socioAsOf = [
    c.socioeconomics?.asOf,
    ...(c.socioeconomics?.facts ?? []).map((f) => f.asOf || f.year),
  ].filter(Boolean) as string[]
  const fxAsOf = [
    c.currency?.asOf,
    ...(c.currency?.facts ?? []).map((f) => f.asOf || f.year),
  ].filter(Boolean) as string[]
  const all = [...socioAsOf, ...fxAsOf, ...years, ...energyAsOf, ...agroAsOf]
  return all[0] ?? null
}

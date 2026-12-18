import { sources } from '../data'
import { useLocale } from '../i18n/LocaleContext'
import {
  countryDisplayName,
  richnessScore,
  topSuppliersShort,
  tradeHighlight,
} from '../lib/metrics'
import {
  arrowLine,
  containsNumericSeries,
  isCleanNumeric,
  observationYear,
  seriesIdForLabel,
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
import {
  readCommodityChart,
  readPartnerBars,
  readPartnerRank,
  readPartnerSlice,
  readSeries,
} from '../lib/observations'
import { BarChart, LineChart } from './Charts'
import { SourceVersions } from './SourceVersions'
import { isTemplateCountry } from '../content/templateCountries'
import { DrcEconomyBrief } from './DrcEconomyBrief'
import { NamEconomyBrief } from './NamEconomyBrief'
import { TemplateEconomyBrief } from './TemplateEconomyBrief'
import { ZmbEconomyBrief } from './ZmbEconomyBrief'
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
  electricity: (l) =>
    /Доступ к электроэнергии|Electricity access/i.test(l) && !/сельск/i.test(l),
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

function absorbVisual(
  visual: OffChartVisual,
  ids: Set<string>,
  labels: Set<string>,
) {
  for (const series of visual.lines) {
    ids.add(series.id)
    const mapped = seriesIdForLabel(series.label)
    if (mapped) ids.add(mapped)
    labels.add(series.label)
  }
  for (const label of visual.chartedLabels) labels.add(label)
}

function unseenFacts(
  facts: EconomyFact[],
  ids: Set<string>,
  labels: Set<string>,
): EconomyFact[] {
  return facts.filter((fact) => {
    if (labels.has(fact.label)) return false
    const id = seriesIdForLabel(fact.label)
    if (!id || !ids.has(id)) return true
    const parts = fact.value
      .split(/\s*→\s*/)
      .map((p) => p.trim())
      .filter(Boolean)
    const numeric = parts.length > 0 && parts.every((p) => isCleanNumeric(p))
    return !(numeric || containsNumericSeries(fact.value))
  })
}

/** Профиль без ряда. Стрелочный ряд не дублируем: его рисует график. */
function profileText(
  text: string | null | undefined,
  gap: string,
): string | null {
  if (text && containsNumericSeries(text)) return null
  if (!text || !text.trim()) return gap
  return text
}

function labelCharted(labels: Set<string>, test: (label: string) => boolean): boolean {
  for (const label of labels) if (test(label)) return true
  return false
}

function OffChartSection({
  heading,
  visual,
  block,
  zambia = false,
}: {
  heading?: string
  visual: OffChartVisual
  block: string
  zambia?: boolean
}) {
  const hasCharts = visual.lines.length > 0 || visual.bars.length > 0
  if (!hasCharts && visual.notes.length === 0) return null
  return (
    <>
      {heading ? <h3>{heading}</h3> : null}
      {hasCharts ? (
        <div className="detailed-brief__charts" data-offchart={block}>
          {visual.lines.map((s) => (
            <LineChart
              key={s.id}
              series={presentSeries(s, zambia)}
              cite={chartCite(s.sourceUrl, zambia)}
            />
          ))}
          {visual.bars.map((g) => (
            <BarChart
              key={g.id}
              title={g.title}
              bars={g.bars}
              asOf={g.asOf}
              note={zambia ? cleanChartNote(g.note) : g.note}
              sourceUrl={g.sourceUrl}
              scale={g.scale}
              cite={chartCite(g.sourceUrl, zambia)}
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
  if (country.iso3 === 'COD') {
    return (
      <div
        className={`one-pager detailed-brief${preview ? ' one-pager--preview' : ''}`}
        data-print-root
      >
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
        <DrcEconomyBrief country={country} />
      </div>
    )
  }
  if (country.iso3 === 'NAM') {
    return (
      <div
        className={`one-pager detailed-brief${preview ? ' one-pager--preview' : ''}`}
        data-print-root
      >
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
        <NamEconomyBrief country={country} />
      </div>
    )
  }
  if (isTemplateCountry(country.iso3)) {
    return (
      <div
        className={`one-pager detailed-brief${preview ? ' one-pager--preview' : ''}`}
        data-print-root
      >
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
        <TemplateEconomyBrief country={country} />
      </div>
    )
  }
  if (country.iso3 === 'ZMB') {
    return (
      <div
        className={`one-pager detailed-brief${preview ? ' one-pager--preview' : ''}`}
        data-print-root
      >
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
        <ZmbEconomyBrief country={country} />
      </div>
    )
  }

  const zambia = country.iso3 === 'ZMB'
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
  const reserveLine =
    (currency?.factors ?? [])
      .filter((f) => f.kind === 'reserves' && containsNumericSeries(f.text))
      .map((f) =>
        arrowLine({
          id: 'reserves',
          label: 'Валютные резервы (вкл. золото)',
          text: f.text,
          years: f.years,
          sourceUrl: f.sourceUrl,
        }),
      )
      .find((s) => s != null) ?? null
  const currencyFacts = (currency?.facts ?? []).filter((f) => {
    if (fxChartIds.has('fxUsd') && /LCU за 1 USD|Изменение к USD/i.test(f.label)) {
      return false
    }
    if (reserveLine && /резерв/i.test(f.label)) return false
    return true
  })
  const currencyFactors = (currency?.factors ?? []).filter((f) => {
    if (
      fxChartIds.has('fxUsd') &&
      containsNumericSeries(f.text) &&
      /за 1 USD|PA\.NUS|LCU/i.test(f.text)
    ) {
      return false
    }
    if (reserveLine && f.kind === 'reserves' && containsNumericSeries(f.text)) return false
    return true
  })
  const showCurrencySummary = Boolean(
    currency?.summary &&
      !(fxChartIds.has('fxUsd') && containsNumericSeries(currency.summary)),
  )
  const uniqSrc = [
    ...new Set(country.iso3 === 'ZMB' ? srcList.map(publisherName) : srcList),
  ]
  const seriesById = (id: string): MetricSeries | undefined => readSeries(country, id)
  const partnerBars = readPartnerBars(country, 'export')
  const partnerSlice = readPartnerSlice(country, 'export')
  const commodity = readCommodityChart(country)

  const charted = chartedSeriesIds(socio)
  const hasPartnerBars = partnerBars.length > 0
  const hasCommodityBars = (commodity?.bars.length ?? 0) > 0
  const plottedIds = new Set<string>(charted)
  for (const id of fxChartIds) plottedIds.add(id)
  const shownLabels = new Set<string>()
  const snapshotTitle = t('briefSnapshotChart')
  const levelTitle = t('briefLevelChart')

  const socioFacts = (socio?.facts ?? []).filter(
    (f) => !isChartedSocioFact(f.label, charted),
  )
  const inflationFact =
    (currency?.facts ?? []).find((f) => /Инфляция CPI/i.test(f.label)) ?? null
  const offSocio = visualizeLeftoverFacts({
    territory: country.iso3,
    facts: socioFacts,
    series: (socio?.series ?? []).map((s) => readSeries(country, s.id) ?? s),
    excludeSeriesIds: charted,
    appendInflation: inflationFact,
    snapshotTitle,
    levelTitle,
  })
  absorbVisual(offSocio, plottedIds, shownLabels)

  const inflationLine = offSocio.lines.find((s) => s.id === 'inflation')
  const currencyFactsForCharts = unseenFacts(
    currencyFacts.filter((f) => {
      if (!/Инфляция CPI/i.test(f.label)) return true
      if (!inflationLine) return true
      const y = observationYear(f.asOf || f.year)
      if (y == null) return false
      return !inflationLine.points.some((p) => p.year === y)
    }),
    plottedIds,
    shownLabels,
  )
  const offCurrency = visualizeLeftoverFacts({
    territory: country.iso3,
    facts: currencyFactsForCharts,
    excludeSeriesIds: plottedIds,
    snapshotTitle,
    levelTitle,
  })
  absorbVisual(offCurrency, plottedIds, shownLabels)

  const offEnergy = visualizeLeftoverFacts({
    territory: country.iso3,
    facts: unseenFacts(energy?.facts ?? [], plottedIds, shownLabels),
    excludeSeriesIds: plottedIds,
    snapshotTitle,
    levelTitle,
  })
  absorbVisual(offEnergy, plottedIds, shownLabels)

  const offAgro = visualizeLeftoverFacts({
    territory: country.iso3,
    facts: unseenFacts(agro?.facts ?? [], plottedIds, shownLabels),
    excludeSeriesIds: plottedIds,
    snapshotTitle,
    levelTitle,
  })
  absorbVisual(offAgro, plottedIds, shownLabels)

  const offLogistics = visualizeLeftoverFacts({
    territory: country.iso3,
    facts: unseenFacts(logistics?.facts ?? [], plottedIds, shownLabels),
    excludeSeriesIds: plottedIds,
    snapshotTitle,
    levelTitle,
  })
  absorbVisual(offLogistics, plottedIds, shownLabels)

  const ownedBySection = new Set(
    [...(energy?.facts ?? []), ...(agro?.facts ?? []), ...(logistics?.facts ?? [])].map(
      (f) => f.label,
    ),
  )
  const offTrade = visualizeLeftoverFacts({
    territory: country.iso3,
    facts: unseenFacts(country.economy ?? [], plottedIds, shownLabels).filter(
      (f) =>
        !ownedBySection.has(f.label) &&
        !(country.iso3 === 'ZMB' && f.label === 'Профиль'),
    ),
    excludeSeriesIds: plottedIds,
    snapshotTitle,
    levelTitle,
  })
  absorbVisual(offTrade, plottedIds, shownLabels)

  const milexSeries = seriesById('milex')
  const milexChart =
    milexSeries && (milexSeries.points?.length ?? 0) >= 2 ? milexSeries : null
  const milexGapNotes = milexChart
    ? []
    : [
        ...new Set(
          (country.defenseBudget ?? [])
            .map((b) => b.note?.trim())
            .filter((n): n is string => Boolean(n)),
        ),
      ]

  const foodExportLabel = labelCharted(shownLabels, (l) =>
    /Продовольствие в товарном экспорте/i.test(l),
  )
    ? null
    : profileText(agro?.foodExport, t('noData'))
  const foodImportLabel = labelCharted(shownLabels, (l) =>
    /Продовольствие в товарном импорте/i.test(l),
  )
    ? null
    : profileText(agro?.foodImport, t('noData'))
  const fertilizerLabel = labelCharted(shownLabels, (l) => /Удобрения/i.test(l))
    ? null
    : profileText(agro?.fertilizers, t('noData'))

  const interesting = (country.interestingFacts ?? [])
    .filter(isEstablishedFact)
    .filter((f) => {
      if (shownLabels.has(f.label)) return false
      const id = seriesIdForLabel(f.label)
      if (!id || !plottedIds.has(id)) return true
      return !(containsNumericSeries(f.value) || isCleanNumeric(f.value))
    })

  return (
    <div
      className={`one-pager detailed-brief${preview ? ' one-pager--preview' : ''}`}
      data-print-root
    >
      {preview ? (
        <div className="one-pager__toolbar no-print">
          <p className="muted small">
            {country.iso3 === 'ZMB'
              ? 'Замбия. Печать / PDF браузера.'
              : t('detailedBriefToolbar').replace('{name}', display)}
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
          {country.iso3 === 'ZMB' ? (
            <>
              <p className="eyebrow">Замбия · 2024</p>
              <h1>Замбия: торговля, электроэнергия и коридоры</h1>
              <p>
                {country.economy.find((item) => item.label === 'Профиль')?.value ??
                  country.summary}
              </p>
              {energy?.summary ? <p>{energy.summary}</p> : null}
              {logistics?.summary ? <p>{logistics.summary}</p> : null}
            </>
          ) : (
            <>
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
            </>
          )}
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

        {country.iso3 === 'ZMB' ? null : (
          <section className="detailed-brief__block" id="brief-summary">
            <h2>{t('briefly')}</h2>
            <p>{country.summary}</p>
          </section>
        )}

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
              <LineChart
                series={presentSeries(seriesById('gdpUsd')!, zambia)}
                cite={chartCite(seriesById('gdpUsd')!.sourceUrl, zambia)}
              />
            ) : null}
            {seriesById('population') ? (
              <LineChart
                series={presentSeries(seriesById('population')!, zambia)}
                cite={chartCite(seriesById('population')!.sourceUrl, zambia)}
              />
            ) : null}
            {hasPartnerBars ? (
              <BarChart
                title={t('socioPartnersChart')}
                bars={partnerBars}
                asOf={partnerSlice.year}
                note={zambia ? cleanChartNote(partnerSlice.release) : partnerSlice.release}
                sourceUrl={partnerSlice.sourceUrl}
                cite={chartCite(partnerSlice.sourceUrl, zambia)}
              />
            ) : null}
            {commodity && hasCommodityBars ? (
              <BarChart
                title={t('socioCommodityChart')}
                bars={commodity.bars}
                asOf={commodity.asOf}
                note={zambia ? cleanChartNote(commodity.note) : commodity.note}
                sourceUrl={commodity.sourceUrl}
                cite={chartCite(commodity.sourceUrl, zambia)}
              />
            ) : null}
            {seriesById('electricity') ? (
              <LineChart
                series={presentSeries(seriesById('electricity')!, zambia)}
                cite={chartCite(seriesById('electricity')!.sourceUrl, zambia)}
              />
            ) : null}
            {seriesById('hdi') ? (
              <LineChart
                series={presentSeries(seriesById('hdi')!, zambia)}
                cite={chartCite(seriesById('hdi')!.sourceUrl, zambia)}
              />
            ) : null}
          </div>
          <OffChartSection visual={offSocio} block="socio" zambia={zambia} />
          <h3>{t('decisionMakersSocio')}</h3>
          <DecisionMakersList
            makers={socio?.decisionMakers}
            hideUnestablished={country.iso3 === 'ZMB'}
          />
        </section>

        <section className="detailed-brief__block" id="brief-trade">
          <h2>{t('trade')}</h2>
          {country.iso3 === 'ZMB' ? (
            <p>{country.economy.find((item) => item.label === 'Профиль')?.value}</p>
          ) : (
            <dl className="detailed-brief__facts">
              <div>
                <dt>{t('exportPartners')}</dt>
                <dd>{tradeHighlight(country, locale)}</dd>
              </div>
            </dl>
          )}
          <OffChartSection visual={offTrade} block="trade" zambia={zambia} />
          {country.iso3 === 'ZMB' ? null : (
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
          )}
          <h3>{t('decisionMakersTrade')}</h3>
          <DecisionMakersList
            makers={country.tradeDecisionMakers}
            hideUnestablished={country.iso3 === 'ZMB'}
          />
        </section>

        <section className="detailed-brief__block" id="brief-energy">
          <h2>{t('energy')}</h2>
          <p>{energy?.summary ?? t('noData')}</p>
          <OffChartSection visual={offEnergy} block="energy" zambia={zambia} />
          <dl className="detailed-brief__facts">
            {(
              [
                [t('oil'), profileText(energy?.oilProduction, t('noData'))],
                [t('gasProduction'), profileText(energy?.gasProduction, t('noData'))],
                [t('power'), profileText(energy?.electricity, t('noData'))],
                [t('exportFuel'), profileText(energy?.exportShare, t('noData'))],
                [t('minerals'), profileText(energy?.minerals, t('noData'))],
                [t('infrastructure'), profileText(energy?.infrastructure, t('noData'))],
              ] as [string, string | null][]
            ).map(([label, value]) =>
              value ? (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ) : null,
            )}
          </dl>
          {(energy?.keyProjects?.length ?? 0) > 0 ? (
            <>
              <h3>{t('keyProjects')}</h3>
              <ul className="detailed-brief__narrative">
                {energy!.keyProjects.map((p, i) => (
                  <li key={`ep-${i}`}>
                    <strong>{p.name}</strong> — {p.status}
                    {p.note ? ` · ${p.note}` : ''}
                    {!zambia && p.sourceUrl ? ` · ${p.sourceUrl}` : ''}
                    {country.iso3 !== 'ZMB' && lacksCheckDate(p) ? ` · ${t('notEstablished')}` : ''}
                  </li>
                ))}
              </ul>
            </>
          ) : null}
          <h3>{t('energyDms')}</h3>
          <DecisionMakersList
            makers={energy?.decisionMakers}
            hideUnestablished={country.iso3 === 'ZMB'}
          />
        </section>

        <section className="detailed-brief__block" id="brief-agro">
          <h2>{t('tabAgro')}</h2>
          <p>{agro?.summary ?? t('noData')}</p>
          <OffChartSection visual={offAgro} block="agro" zambia={zambia} />
          <dl className="detailed-brief__facts">
            {(
              [
                [t('agroCrops'), agro?.crops?.trim() ? agro.crops : t('noData')],
                [t('agroFoodExport'), foodExportLabel],
                [t('agroFoodImport'), foodImportLabel],
                [t('agroFertilizers'), fertilizerLabel],
                [t('agroRisks'), agro?.risks?.trim() ? agro.risks : t('noData')],
              ] as [string, string | null][]
            ).map(([label, value]) =>
              value ? (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ) : null,
            )}
          </dl>
          <h3>{t('decisionMakersAgro')}</h3>
          <DecisionMakersList
            makers={agro?.decisionMakers}
            hideUnestablished={country.iso3 === 'ZMB'}
          />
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
                {!zambia && n.sourceUrl ? ` · ${n.sourceUrl}` : ''}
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
          <OffChartSection visual={offLogistics} block="logistics" zambia={zambia} />
          <h3>{t('decisionMakersLogistics')}</h3>
          <DecisionMakersList
            makers={logistics?.decisionMakers}
            hideUnestablished={country.iso3 === 'ZMB'}
          />
        </section>

        <section className="detailed-brief__block" id="brief-currency">
          <h2>{t('tabCurrency')}</h2>
          {showCurrencySummary ? <p>{currency?.summary}</p> : null}
          {currency?.note ? (
            <p className="muted small">
              {t('caveat')}: {currency.note}
            </p>
          ) : null}
          {(currency?.series?.length ?? 0) > 0 || reserveLine ? (
            <div className="detailed-brief__charts">
              {(currency?.series ?? []).map((s) => {
                const series = readSeries(country, s.id) ?? s
                return (
                  <LineChart
                    key={s.id}
                    series={presentSeries(series, zambia)}
                    cite={chartCite(series.sourceUrl, zambia)}
                  />
                )
              })}
              {reserveLine ? (
                <LineChart
                  series={presentSeries(reserveLine, zambia)}
                  cite={chartCite(reserveLine.sourceUrl, zambia)}
                />
              ) : null}
            </div>
          ) : (
            <p className="muted">
              {currency?.seriesGap ?? t('currencyGap')}
            </p>
          )}
          <OffChartSection
            heading={country.iso3 === 'ZMB' ? undefined : t('briefOtherMetrics')}
            visual={offCurrency}
            block="currency"
            zambia={zambia}
          />
          <h3>{t('currencyFactors')}</h3>
          {currencyFactors.length > 0 ? (
            <ul className="detailed-brief__narrative">
              {currencyFactors.map((f, i) => (
                <li key={`fxk-${i}`}>
                  <strong>{t(FX_KIND_KEY[f.kind])}</strong>
                  {f.years ? ` · ${f.years}` : ''}: {f.text}
                  {!zambia && f.sourceUrl ? ` · ${f.sourceUrl}` : ''}
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted small">{t('noData')}</p>
          )}
          <h3>{t('decisionMakersCurrency')}</h3>
          <DecisionMakersList
            makers={currency?.decisionMakers}
            hideUnestablished={country.iso3 === 'ZMB'}
          />
        </section>

        <section className="detailed-brief__block" id="brief-vts">
          <h2>{t('vts')}</h2>
          {milexChart ? (
            <div className="detailed-brief__charts" data-offchart="vts">
              <LineChart
                series={presentSeries(milexChart, zambia)}
                cite={chartCite(milexChart.sourceUrl, zambia)}
              />
            </div>
          ) : (
            <p>
              <strong>Milex:</strong> {t('noData')}
            </p>
          )}
          {milexGapNotes.length > 0 ? (
            <ul className="detailed-brief__narrative">
              {milexGapNotes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          ) : null}
          <dl className="detailed-brief__facts">
            <div>
              <dt>{t('suppliers')}</dt>
              <dd>{topSuppliersShort(country, 5, locale)}</dd>
            </div>
          </dl>
          <SourceVersions territory={country.iso3} indicator="milex" />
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
          <DecisionMakersList
            makers={country.decisionMakers}
            hideUnestablished={country.iso3 === 'ZMB'}
          />
        </section>

        {interesting.length > 0 ? (
          <section className="detailed-brief__block" id="brief-facts">
            <h2>{t('facts')}</h2>
            <ul className="detailed-brief__narrative">
              {interesting.map((f, i) => (
                <li key={`if-${i}`}>
                  <strong>{f.label}:</strong> {f.value}
                  {factAsOf(f) ? ` (${factAsOf(f)})` : ''}
                  {!zambia && f.sourceUrl ? ` · ${f.sourceUrl}` : ''}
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
          {country.iso3 === 'ZMB' ? null : (
            <p className="one-pager__disclaimer">{sources.disclaimer}</p>
          )}
        </section>
      </article>
    </div>
  )
}

function chartCite(url: string | undefined, zambia: boolean): string | undefined {
  if (!zambia || !url) return undefined
  if (/worldbank\.org/i.test(url)) return 'Всемирный банк'
  if (/oec\.world/i.test(url)) return 'BACI / OEC'
  if (/sipri/i.test(url)) return 'SIPRI'
  if (/comtrade/i.test(url)) return 'UN Comtrade'
  if (/fao\.org/i.test(url)) return 'FAO'
  if (/ilostat\.ilo\.org/i.test(url)) return 'МОТ'
  if (/undp\.org|ourworldindata\.org/i.test(url)) return 'ПРООН'
  return undefined
}

function softenCodes(text: string): string {
  let next = text.replace(/World Bank WDI/gi, 'Всемирный банк')
  next = next.replace(/\b[A-Z]{2}(?:\.[A-Z0-9]+)+\b/g, '')
  next = next.replace(/\s+via\s+WDI\b/gi, '')
  next = next.replace(/\bWDI\b/g, 'Всемирный банк')
  return next
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;)])/g, '$1')
    .replace(/\(\s*\)/g, '')
    .trim()
}

function cleanChartNote(note?: string): string | undefined {
  if (!note) return note
  const text = softenCodes(note)
  if (!text || text === 'Всемирный банк') return undefined
  return text
}

function presentSeries(series: MetricSeries, zambia: boolean): MetricSeries {
  if (!zambia) return series
  const note = cleanChartNote(series.note)
  const label = softenCodes(series.label) || series.label
  if (note === series.note && label === series.label) return series
  return { ...series, note, label }
}

function publisherName(source: string): string {
  if (/world bank|^https:\/\/data\.worldbank\.org/i.test(source)) return 'Всемирный банк'
  if (/ilostat\.ilo\.org/i.test(source)) return 'МОТ'
  if (/undp\.org/i.test(source)) return 'ПРООН'
  if (/^SIPRI via WDI$/i.test(source)) return 'SIPRI'
  if (/^FAO\/WDI/i.test(source)) return 'FAO'
  return source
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

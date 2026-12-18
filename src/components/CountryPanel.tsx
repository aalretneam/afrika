import type {
  CountryProfile,
  EconomyFact,
  FxFactorKind,
  MapTab,
} from '../types'
import { confidenceLabel } from '../data'
import { useLocale } from '../i18n/LocaleContext'
import { lacksCheckDate } from '../lib/claims'
import { countryTabHref } from '../lib/countryLink'
import { countryDisplayName } from '../lib/metrics'
import { defenseAmount, defenseYearLabel } from '../lib/milex'
import {
  readDefense,
  readPartnerRank,
  readPartnerSlice,
  readSeries,
} from '../lib/observations'
import type { MessageKey } from '../i18n/messages'
import { BarChart, LineChart, Sparkline } from './Charts'
import { isTemplateCountry } from '../content/templateCountries'
import { TEMPLATE_ISSUE_LABEL } from '../content/templateCountries'
import { hyphenate } from '../lib/templateText'
import { hasPaidDossier } from '../lib/paidDossier'
import {
  DrcAgroCharts,
  DrcEnergyExtra,
  DrcLogisticsExtra,
  DrcPovertyNote,
  DrcTradeLead,
  DrcVtsLead,
} from './DrcCardExtras'
import {
  NamAgroCharts,
  NamEnergyExtra,
  NamLogisticsExtra,
  NamPovertyNote,
  NamTradeLead,
  NamVtsLead,
} from './NamCardExtras'
import {
  TemplateAgroCharts,
  TemplateEnergyExtra,
  TemplateLogisticsExtra,
  TemplateTradeLead,
  TemplateVtsLead,
} from './TemplateCardExtras'
import { SourceVersions } from './SourceVersions'
import { DecisionMakersList } from './DecisionMakersList'

interface Props {
  country: CountryProfile | null
  tab: MapTab
  onTabChange?: (tab: MapTab) => void
  onClose: () => void
  onPrint?: (country: CountryProfile) => void
  onPrintBrief?: (country: CountryProfile) => void
  onOpenDossier?: (country: CountryProfile) => void
  onOpenMarket?: (country: CountryProfile) => void
  onAddCompare?: (country: CountryProfile) => void
  compareMode?: boolean
  watched?: boolean
  onToggleWatch?: (country: CountryProfile) => void
}

const PANEL_TABS: { id: MapTab; label: MessageKey; hint: MessageKey }[] = [
  { id: 'socio', label: 'tabSocio', hint: 'tabSocioHint' },
  { id: 'trade', label: 'tabTrade', hint: 'tabTradeHint' },
  { id: 'vts', label: 'tabVts', hint: 'tabVtsHint' },
  { id: 'energy', label: 'tabEnergy', hint: 'tabEnergyHint' },
  { id: 'agro', label: 'tabAgro', hint: 'tabAgroHint' },
  { id: 'logistics', label: 'tabLogistics', hint: 'tabLogisticsHint' },
  { id: 'currency', label: 'tabCurrency', hint: 'tabCurrencyHint' },
]

function factAsOf(e: EconomyFact): string | undefined {
  return e.asOf || e.year
}

function arrowDump(value: string): boolean {
  return value.includes('→')
}

/** Код показателя и заметка редактору на карточке Замбии не печатаются. */
function zambiaNote(note: string | undefined, sourceUrl: string | undefined): string | undefined {
  if (!note?.trim()) return undefined
  if (/не выдумывать|иначе gap|keyless|без World|сверять|не установлен|редактор/i.test(note)) {
    return undefined
  }
  if (/worldbank\.org/i.test(sourceUrl ?? '') || /\bWDI\b|World Bank|PA\.NUS|SI\.POV/i.test(note)) {
    return 'Всемирный банк'
  }
  return note
}

function FactCite({
  e,
  sourceLabel,
  zambia = false,
  hyphen = false,
}: {
  e: EconomyFact
  sourceLabel: string
  zambia?: boolean
  hyphen?: boolean
}) {
  const { t } = useLocale()
  const raw = zambia && arrowDump(e.value) ? null : e.value
  const value = hyphen && raw ? hyphenate(raw) : raw
  const noteRaw = zambia ? zambiaNote(e.note, e.sourceUrl) : e.note
  const note = hyphen && noteRaw ? hyphenate(noteRaw) : noteRaw
  const dash = hyphen ? ' - ' : ' — '
  return (
    <>
      {value}
      {note ? <span className="muted">{dash}{note}</span> : null}
      {e.sourceUrl ? (
        <>
          {' '}
          <a
            className="fact-source"
            href={e.sourceUrl}
            target="_blank"
            rel="noreferrer"
          >
            {sourceLabel}
          </a>
        </>
      ) : null}
      {!zambia && e.factStatus === 'editorial' ? (
        <span className="muted">
          {' '}
          — {t('editorialFlag').replace('{date}', e.checkedAt || '—')}
        </span>
      ) : null}
    </>
  )
}

export function CountryPanel({
  country,
  tab,
  onClose,
  onPrint,
  onPrintBrief,
  onOpenDossier,
  onOpenMarket,
  onAddCompare,
  compareMode = false,
  watched = false,
  onToggleWatch,
  onTabChange,
}: Props) {
  const { locale, t } = useLocale()
  if (!country) return null

  const tabEyebrow: Record<MapTab, MessageKey> = {
    socio: 'panelSocio',
    trade: 'panelTrade',
    vts: 'panelVts',
    energy: 'panelEnergy',
    agro: 'panelAgro',
    logistics: 'panelLogistics',
    currency: 'panelCurrency',
  }

  const fxKindLabel: Record<FxFactorKind, MessageKey> = {
    commodity: 'fxKindCommodity',
    inflation: 'fxKindInflation',
    reserves: 'fxKindReserves',
    capital_controls: 'fxKindControls',
    regime: 'fxKindRegime',
  }

  const coopVts = (country.cooperationTop5 ?? []).filter(
    (p) => p.kind === 'defense' || p.kind === 'both',
  )
  const energy = country.energy
  const agro = country.agriculture
  const logistics = country.logistics
  const socio = country.socioeconomics
  const currency = country.currency
  const conf = (c: string) => confidenceLabel(c, locale)
  const nd = t('noData')
  const seriesById = (id: string) => readSeries(country, id)
  const defense = readDefense(country)
  const zambia = country.iso3 === 'ZMB'
  const drc = country.iso3 === 'COD'
  const nam = country.iso3 === 'NAM'
  const template = isTemplateCountry(country.iso3)
  const prose = zambia || drc || nam || template
  const copy = (value: string | null | undefined) => {
    const text = value?.trim() ? value : nd
    return template ? hyphenate(text) : text
  }
  const pctText = (pct: number) => {
    const text = pct.toFixed(1)
    return prose ? text.replace('.', ',') : text
  }
  const showFact = (e: EconomyFact, sparked = false) =>
    !(prose && arrowDump(e.value) && !sparked)

  return (
    <aside className="panel no-print" aria-modal="true" role="dialog">
      <header className="panel__header">
        <div>
          <p className="eyebrow">
            {t(tabEyebrow[tab])}
            {' · '}
            {t('panelAfrica')}
          </p>
          <h2>{countryDisplayName(country, locale)}</h2>
          <p className="panel__en">{country.nameEn}</p>
          {locale === 'en' && !prose ? (
            <p className="muted small">{t('dataRuNote')}</p>
          ) : null}
          <div className="panel__tools">
            <a className="btn btn--small" href={`/business?country=${country.iso3}`}>
              {locale === 'en' ? 'Business opportunities · RU' : 'Бизнес-возможности'} ↗
            </a>
            {onToggleWatch ? (
              <button
                type="button"
                className={`btn btn--small${watched ? ' is-active' : ' btn--ghost'}`}
                aria-pressed={watched}
                aria-label={watched ? t('watchlistUnstar') : t('watchlistStar')}
                onClick={() => onToggleWatch(country)}
              >
                {watched ? `★ ${t('watchlistAdded')}` : `☆ ${t('watchlistAdd')}`}
              </button>
            ) : null}
            {onPrint ? (
              <button
                type="button"
                className="btn btn--small"
                onClick={() => onPrint(country)}
              >
                {prose ? 'Краткая справка' : t('onePagerPdf')}
              </button>
            ) : null}
            {onPrintBrief ? (
              <button
                type="button"
                className="btn btn--small btn--ghost"
                onClick={() => onPrintBrief(country)}
              >
                {prose ? 'Экономика и риски' : t('detailedBriefPdf')}
              </button>
            ) : null}
            {onOpenDossier && hasPaidDossier(country.iso3) ? (
              <button
                type="button"
                className="btn btn--small btn--ghost"
                onClick={() => onOpenDossier(country)}
              >
                {drc || nam ? 'Сырье и внешняя торговля' : zambia ? 'Медь и внешняя торговля' : template ? 'Внешняя торговля' : t('dossierPdf')}
              </button>
            ) : null}
            {onOpenMarket && prose ? (
              <button
                type="button"
                className="btn btn--small btn--ghost"
                onClick={() => onOpenMarket(country)}
              >
                Ввоз товаров
              </button>
            ) : null}
            {onAddCompare ? (
              <button
                type="button"
                className="btn btn--small btn--ghost"
                onClick={() => onAddCompare(country)}
              >
                {compareMode ? t('inCompare') : t('addCompare')}
              </button>
            ) : null}
            <a className="btn btn--small btn--ghost" href={countryTabHref(country.iso3, tab)}>
              {t('tabLink')}
            </a>
          </div>
        </div>
        <button type="button" className="panel__close" onClick={onClose} aria-label={t('close')}>
          ×
        </button>
      </header>

      {onTabChange ? (
        <div className="panel__tabs" role="tablist" aria-label={t('tablistAria')}>
          {PANEL_TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              title={t(item.hint)}
              className={`panel__tab${tab === item.id ? ' is-active' : ''}`}
              onClick={() => onTabChange(item.id)}
            >
              {t(item.label)}
            </button>
          ))}
        </div>
      ) : null}

      <div className="panel__body">
        {zambia ? (
          <p className="muted small panel__doc-line">
            {onOpenDossier ? (
              <button type="button" onClick={() => onOpenDossier(country)}>
                Медь и внешняя торговля, 14 декабря 2026
              </button>
            ) : (
              <span>Медь и внешняя торговля, 14 декабря 2026</span>
            )}
            {' · '}
            {onOpenMarket ? (
              <button type="button" onClick={() => onOpenMarket(country)}>
                Ввоз товаров, 14 декабря 2026
              </button>
            ) : (
              <span>Ввоз товаров, 14 декабря 2026</span>
            )}
          </p>
        ) : null}
        {drc || nam ? (
          <p className="muted small panel__doc-line">
            {onOpenDossier ? (
              <button type="button" onClick={() => onOpenDossier(country)}>
                {nam ? 'Сырье и внешняя торговля, 18 декабря 2026' : 'Сырье и внешняя торговля, 14 декабря 2026'}
              </button>
            ) : (
              <span>{nam ? 'Сырье и внешняя торговля, 18 декабря 2026' : 'Сырье и внешняя торговля, 14 декабря 2026'}</span>
            )}
            {' · '}
            {onOpenMarket ? (
              <button type="button" onClick={() => onOpenMarket(country)}>
                {nam ? 'Ввоз товаров, 18 декабря 2026' : 'Ввоз товаров, 14 декабря 2026'}
              </button>
            ) : (
              <span>{nam ? 'Ввоз товаров, 18 декабря 2026' : 'Ввоз товаров, 14 декабря 2026'}</span>
            )}
          </p>
        ) : null}
        {template ? (
          <p className="muted small panel__doc-line">
            {onOpenDossier ? (
              <button type="button" onClick={() => onOpenDossier(country)}>
                Внешняя торговля, {TEMPLATE_ISSUE_LABEL}
              </button>
            ) : (
              <span>Внешняя торговля, {TEMPLATE_ISSUE_LABEL}</span>
            )}
            {' · '}
            {onOpenMarket ? (
              <button type="button" onClick={() => onOpenMarket(country)}>
                Ввоз товаров, {TEMPLATE_ISSUE_LABEL}
              </button>
            ) : (
              <span>Ввоз товаров, {TEMPLATE_ISSUE_LABEL}</span>
            )}
          </p>
        ) : null}
        {(country.interestingFacts?.length ?? 0) > 0 && (
          <section className="panel__facts-highlight">
            <h3>{t('facts')}</h3>
            <dl className="facts">
              {country.interestingFacts!.map((e, i) => (
                <div key={i}>
                  <dt>
                    {copy(e.label)}
                    {factAsOf(e) ? ` (${copy(factAsOf(e))})` : ''}
                  </dt>
                  <dd>
                    <FactCite e={e} sourceLabel={t('source')} zambia={prose} hyphen={template} />
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        {tab === 'socio' && (
          <>
            <section>
              {zambia ? <p className="eyebrow">Замбия · 2024</p> : drc ? <p className="eyebrow">ДР Конго · 2024</p> : nam ? <p className="eyebrow">Намибия · 2024</p> : <h3>{t('socioSummary')}</h3>}
              <p>{copy(socio?.summary)}</p>
              {drc ? <DrcPovertyNote /> : null}
              {nam ? <NamPovertyNote /> : null}
              {socio?.note && !(prose && !zambiaNote(socio.note, socio.sourceUrl)) ? (
                <p className="muted small">
                  {t('caveat')}: {prose ? zambiaNote(socio.note, socio.sourceUrl) : socio.note}
                </p>
              ) : null}
            </section>
            <section>
              <h3>{t('keyFigures')}</h3>
              <dl className="facts">
                {(socio?.facts ?? []).map((e, i) => {
                  const sparkId =
                    e.label.includes('ВВП (текущие')
                      ? 'gdpUsd'
                      : e.label.startsWith('Население')
                        ? 'population'
                        : e.label.includes('Безработица')
                          ? 'unemployment'
                          : e.label.includes('Инфляция')
                            ? 'inflation'
                            : null
                  const spark = sparkId ? seriesById(sparkId) : null
                  const sparked = Boolean(spark?.points && spark.points.length >= 2)
                  if (!showFact(e, sparked)) return null
                  return (
                    <div key={i}>
                      <dt>
                        {e.label}
                        {factAsOf(e) ? ` (${factAsOf(e)})` : ''}
                        {sparked ? (
                          <>
                            {' '}
                            <Sparkline
                              points={spark!.points}
                              ariaLabel={e.label}
                            />
                          </>
                        ) : null}
                      </dt>
                      <dd>
                        <FactCite e={e} sourceLabel={t('source')} zambia={prose} hyphen={template} />
                      </dd>
                    </div>
                  )
                })}
              </dl>
            </section>
            {zambia ? <ZambiaPovertyCharts country={country} /> : null}
            <section>
              <h3>{t('decisionMakersSocio')}</h3>
              <DecisionMakersList makers={socio?.decisionMakers} hideUnestablished={prose} />
            </section>
            {(socio?.sources?.length ?? 0) > 0 ? (
              <section>
                <h3>{t('sources')}</h3>
                <p className="muted small">{socio!.sources!.join(' · ')}</p>
              </section>
            ) : null}
          </>
        )}

        {tab === 'trade' && (
          <>
            <section>
              {drc ? <DrcTradeLead /> : nam ? <NamTradeLead /> : zambia ? <p className="eyebrow">Замбия · 2024</p> : template ? <TemplateTradeLead country={country} /> : <h3>{t('economy')}</h3>}
              <dl className="facts">
                {country.economy.map((e, i) =>
                  showFact(e) ? (
                    <div key={i}>
                      <dt>
                        {e.label}
                        {factAsOf(e) ? ` (${factAsOf(e)})` : ''}
                      </dt>
                      <dd>
                        <FactCite e={e} sourceLabel={t('source')} zambia={prose} hyphen={template} />
                      </dd>
                    </div>
                  ) : null,
                )}
              </dl>
            </section>

            <section>
              <h3>{t('exportImport')}</h3>
              <ul className="stack-list">
                {country.trade.map((row, i) => (
                  <li key={i}>
                    <strong>{row.role === 'export' ? t('export') : t('import')}</strong>
                    {row.year || row.asOf ? ` · ${row.asOf || row.year}` : ''}
                    {prose ? null : (
                      <>
                        {': '}
                        {row.partners}
                      </>
                    )}
                    {!prose && row.goods ? (
                      <>
                        <br />
                        <span className="muted">
                          {t('goods')}: {row.goods}
                        </span>
                      </>
                    ) : null}
                    {!prose && (row.partnerShares?.length ?? 0) > 0 ? (
                      <>
                        <br />
                        <span className="muted">
                          {t('partnerShares')}:{' '}
                          {row
                            .partnerShares!.map((s) => {
                              const who = s.iso3 ? `${s.name} (${s.iso3})` : s.name
                              return s.pct != null ? `${who} ${s.pct.toFixed(1)}%` : who
                            })
                            .join('; ')}
                        </span>
                      </>
                    ) : null}
                    {row.note && !(drc && /без World|срез/i.test(row.note)) ? (
                      <>
                        <br />
                        <span className="muted">
                          {t('caveat')}: {row.note}
                        </span>
                      </>
                    ) : null}
                    {row.sourceUrl ? (
                      <>
                        {' '}
                        <a
                          className="fact-source"
                          href={row.sourceUrl}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {t('source')}
                        </a>
                      </>
                    ) : null}
                  </li>
                ))}
              </ul>
            </section>

            <section>
              <h3>{t('top5Trade')}</h3>
              {prose ? null : <p className="muted small">{t('top5TradeHint')}</p>}
              {country.trade.map((row) => {
                const ranked = readPartnerRank(country, row.role)
                if (!ranked.length) return null
                const year = readPartnerSlice(country, row.role).year || row.asOf || row.year
                return (
                  <div key={`rank-${row.role}`}>
                    <p className="muted small">
                      <strong>
                        {row.role === 'export' ? t('export') : t('import')}
                      </strong>
                      {year ? ` · ${template ? hyphenate(year) : year}` : ''}
                    </p>
                    {prose ? (
                      <BarChart
                        title={row.role === 'export' ? 'Покупатели' : 'Поставщики'}
                        bars={ranked
                          .filter((s) => s.pct != null)
                          .map((s) => ({ name: template ? hyphenate(s.name) : s.name, pct: s.pct as number }))}
                        asOf={year ? (template ? hyphenate(year) : year) : undefined}
                        scale="share"
                        cite="CEPII, BACI, 2024"
                      />
                    ) : (
                    <ol className="stack-list">
                      {ranked.map((s, i) => (
                        <li key={`${row.role}-${s.iso3 || s.name}`}>
                          <strong>
                            {i + 1}. {s.name}
                          </strong>
                          {s.iso3 ? <span className="muted"> · {s.iso3}</span> : null}
                          {s.pct != null ? ` — ${pctText(s.pct)}%` : ''}
                          {s.valueUsd ? (
                            <span className="muted">
                              {' '}
                              · {zambia ? s.valueUsd.replace(/(\d)\.(\d)/g, '$1,$2') : s.valueUsd}
                            </span>
                          ) : null}
                        </li>
                      ))}
                    </ol>
                    )}
                  </div>
                )
              })}
              {country.trade.every((row) => !row.partnerShares?.length) ? (
                <p className="muted small">{nd}</p>
              ) : null}
            </section>

            <section>
              <h3>{t('decisionMakersTrade')}</h3>
              <DecisionMakersList makers={country.tradeDecisionMakers} hideUnestablished={prose} />
            </section>

            <section>
              <h3>{t('sources')}</h3>
              <p className="muted small">{country.sources.join(' · ')}</p>
            </section>
          </>
        )}

        {tab === 'vts' && (
          <>
            {drc ? <DrcVtsLead /> : nam ? <NamVtsLead /> : zambia ? <p className="eyebrow">Замбия · 2025</p> : template ? <TemplateVtsLead country={country} /> : null}
            {zambia ? (
              <p>
                В первоначальном плане 2026 года функция «Оборона» — 469,6 млн долларов, или 4,69% расходов. Программа
                4170 с дополнениями — 15,22 млн долларов. Законы не выделяют в ней иностранного контрагента, поэтому
                суммой военно-технического сотрудничества она не является.
              </p>
            ) : null}
            <section>
              <h3>{t('defenseBudget')}</h3>
              <div className="budget-bars">
                {defense.map((b) => {
                  const max = Math.max(
                    ...defense.map((x) => x.usdMillion ?? 0),
                    1,
                  )
                  const pct = b.usdMillion != null ? (b.usdMillion / max) * 100 : 0
                  return (
                    <div key={`${b.year}-${b.observationYear ?? ''}`} className="budget-row">
                      <span className="budget-year">{defenseYearLabel(b)}</span>
                      <div className="budget-track">
                        <div
                          className={`budget-fill${b.usdMillion == null ? ' is-empty' : ''}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="budget-val">
                        {defenseAmount(b, locale)}
                        {b.pctGdp != null ? ` · ${b.pctGdp}% ВВП` : ''}
                      </span>
                    </div>
                  )
                })}
              </div>
              <SourceVersions territory={country.iso3} indicator="milex" />
              {defense.some((b) => b.note || b.sourceUrl) && (
                <p className="muted small">
                  {defense
                    .filter((b) => b.note || b.sourceUrl)
                    .map((b) => {
                      const bits = [`${b.year}: ${b.note ?? ''}`.trim()]
                      return bits[0]
                    })
                    .join(' · ')}
                  {defense.some((b) => b.sourceUrl) ? (
                    <>
                      {' · '}
                      <a
                        className="fact-source"
                        href={
                          defense.find((b) => b.sourceUrl)?.sourceUrl
                        }
                        target="_blank"
                        rel="noreferrer"
                      >
                        {t('sourceMilex')}
                      </a>
                    </>
                  ) : null}
                </p>
              )}
            </section>

            <section>
              <h3>{t('armsSuppliers')}</h3>
              <ul className="stack-list">
                {country.suppliers.map((s, i) => (
                  <li key={i}>
                    <strong>{copy(s.country)}</strong>
                    {template ? ' - ' : ' — '}
                    {copy(s.items)}
                    <span className="chip">{t('confShort')} {conf(s.confidence)}</span>
                    {s.note ? <span className="muted"> · {s.note}</span> : null}
                    {s.asOf ? <span className="muted"> · {s.asOf}</span> : null}
                    {s.sourceUrl ? (
                      <>
                        {' '}
                        <a
                          className="fact-source"
                          href={s.sourceUrl}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {t('source')}
                        </a>
                      </>
                    ) : null}
                  </li>
                ))}
              </ul>
            </section>

            <section>
              <h3>{t('top5Vts')}</h3>
              <ul className="stack-list coop-list">
                {(coopVts.length ? coopVts : country.cooperationTop5 ?? []).map((p) => (
                  <li key={`v-${p.rank}-${p.country}`}>
                    <strong>
                      {p.rank}. {p.country}
                    </strong>
                    <span className="chip">
                      {p.kind === 'both' ? t('kindBoth') : p.kind === 'defense' ? t('kindDefense') : t('kindTrade')}
                    </span>
                    <span className="chip">{t('confShort')} {conf(p.confidence)}</span>
                    <br />
                    <span>
                      {t('militaryProducts')}: {p.militaryProducts ?? nd}
                    </span>
                    {p.note ? (
                      <>
                        <br />
                        <span className="muted">{t('caveat')}: {p.note}</span>
                      </>
                    ) : null}
                  </li>
                ))}
              </ul>
            </section>

            <section>
              <h3>{t('decisionMakersVts')}</h3>
              <DecisionMakersList makers={country.decisionMakers} hideUnestablished={prose} />
            </section>

            {(country.agreements?.length ?? 0) > 0 && (
              <section>
                <h3>{t('agreements')}</h3>
                <ul className="stack-list">
                  {country.agreements.map((a, i) => (
                    <li key={i}>
                      <strong>{a.title}</strong>
                      {a.year ? <span className="muted"> · {a.year}</span> : null}
                      {a.parties ? <span className="muted"> · {a.parties}</span> : null}
                      <br />
                      <span>{a.status}</span>
                      <span className="chip">{t('confShort')} {conf(a.confidence)}</span>
                      {a.note ? <span className="muted"> · {a.note}</span> : null}
                      {a.sourceUrl ? (
                        <>
                          {' '}
                          <a
                            className="fact-source"
                            href={a.sourceUrl}
                            target="_blank"
                            rel="noreferrer"
                          >
                            {t('source')}
                          </a>
                        </>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {(country.marketNeeds?.length ?? 0) > 0 && (
              <section>
                <h3>{t('marketNeeds')}</h3>
                <ul className="stack-list">
                  {country.marketNeeds!.map((n) => (
                    <li key={n.rank}>
                      <strong>
                        {n.rank}. {n.need}
                      </strong>
                      <span className="chip">{t('confShort')} {conf(n.confidence)}</span>
                      <br />
                      <span className="muted">{n.why}</span>
                      {n.basis ? (
                        <>
                          <br />
                          <span className="muted">{t('basis')}: {n.basis}</span>
                        </>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {(country.marketChannels?.length ?? 0) > 0 && (
              <section>
                <h3>{t('marketChannels')}</h3>
                <ul className="stack-list">
                  {country.marketChannels!.map((ch, i) => (
                    <li key={i}>
                      <strong>{copy(ch.channel)}</strong>
                      {template ? ' - ' : ' — '}
                      {copy(ch.when)}
                      {ch.note ? <span className="muted"> · {ch.note}</span> : null}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {(country.redFlags?.length ?? 0) > 0 && (
              <section>
                <h3>{t('redFlags')}</h3>
                <ul className="stack-list">
                  {country.redFlags!.map((f, i) => (
                    <li key={i}>{copy(f)}</li>
                  ))}
                </ul>
              </section>
            )}

            {(country.caveats?.length ?? 0) > 0 && (
              <section>
                <h3>{t('caveats')}</h3>
                <ul className="stack-list">
                  {country.caveats!.map((f, i) => (
                    <li key={i} className="muted">
                      {f}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <section>
              <h3>{t('sources')}</h3>
              <p className="muted small">{country.sources.join(' · ')}</p>
            </section>
          </>
        )}

        {tab === 'energy' && energy && (
          <>
            <section>
              {zambia ? (
                <p className="eyebrow">Замбия · 2024</p>
              ) : drc ? (
                <p className="eyebrow">ДР Конго · 2024</p>
              ) : nam ? (
                <p className="eyebrow">Намибия · 2024</p>
              ) : (
                <h3>{t('overview')}</h3>
              )}
              <p className="panel__summary">{copy(energy.summary)}</p>
              {zambia ? <ZambiaEnergyBrief country={country} /> : null}
              {drc ? <DrcEnergyExtra country={country} /> : null}
              {nam ? <NamEnergyExtra country={country} /> : null}
              {template ? <TemplateEnergyExtra country={country} /> : null}
              <p className="muted small">
                {t('energyConfidence')}: {conf(energy.confidence)}
                {energy.note && !(drc && /не выдумывать|критична связка/i.test(energy.note)) ? ` · ${energy.note}` : ''}
              </p>
            </section>

            <section>
              <h3>{t('oilGasReserves')}</h3>
              <dl className="facts">
                <div>
                  <dt>{t('oilProduction')}</dt>
                  <dd>{copy(energy.oilProduction)}</dd>
                </div>
                <div>
                  <dt>{t('gasProduction')}</dt>
                  <dd>{copy(energy.gasProduction)}</dd>
                </div>
                <div>
                  <dt>{t('reserves')}</dt>
                  <dd>{copy(energy.reserves)}</dd>
                </div>
                <div>
                  <dt>{t('exploration')}</dt>
                  <dd>
                    {copy(energy.exploration)}
                    {energy.exploration &&
                    !prose &&
                    !/нет данных/i.test(energy.exploration) ? (
                      <span className="muted"> · {t('notEstablished')}</span>
                    ) : null}
                  </dd>
                </div>
                <div>
                  <dt>{t('exportShare')}</dt>
                  <dd>{copy(energy.exportShare)}</dd>
                </div>
              </dl>
            </section>

            <section>
              <h3>{t('mineralsPower')}</h3>
              <dl className="facts">
                <div>
                  <dt>{t('minerals')}</dt>
                  <dd>{copy(energy.minerals)}</dd>
                </div>
                <div>
                  <dt>{t('electricity')}</dt>
                  <dd>{copy(energy.electricity)}</dd>
                </div>
                <div>
                  <dt>{t('infrastructure')}</dt>
                  <dd>{copy(energy.infrastructure)}</dd>
                </div>
              </dl>
            </section>

            {(energy.facts?.length ?? 0) > 0 && (
              <section>
                <h3>{t('keyFigures')}</h3>
                <dl className="facts">
                  {energy.facts.map((e, i) =>
                    showFact(e) && !(zambia && /eia\.gov/i.test(e.sourceUrl ?? '')) && !(prose && /военн/i.test(e.label)) ? (
                      <div key={i}>
                        <dt>
                          {e.label}
                          {factAsOf(e) ? ` (${factAsOf(e)})` : ''}
                        </dt>
                        <dd>
                          <FactCite e={e} sourceLabel={t('source')} zambia={prose} hyphen={template} />
                        </dd>
                      </div>
                    ) : null,
                  )}
                </dl>
              </section>
            )}

            <section>
              <h3>{t('buyers')}</h3>
              <ul className="stack-list">
                {(energy.buyers ?? []).map((a, i) => (
                  <li key={i}>
                    <strong>{copy(a.name)}</strong>
                    {template ? ' - ' : ' — '}
                    {copy(a.role)}
                    {a.confidence ? (
                      <span className="chip">{t('confShort')} {conf(a.confidence)}</span>
                    ) : null}
                    {a.note ? <span className="muted"> · {copy(a.note)}</span> : null}
                    {!prose && lacksCheckDate(a) ? (
                      <span className="muted"> · {t('notEstablished')}</span>
                    ) : null}
                  </li>
                ))}
              </ul>
            </section>

            <section>
              <h3>{t('energySuppliers')}</h3>
              <ul className="stack-list">
                {(energy.suppliers ?? []).map((a, i) => (
                  <li key={i}>
                    <strong>{copy(a.name)}</strong>
                    {template ? ' - ' : ' — '}
                    {copy(a.role)}
                    {a.confidence ? (
                      <span className="chip">{t('confShort')} {conf(a.confidence)}</span>
                    ) : null}
                    {a.note ? <span className="muted"> · {copy(a.note)}</span> : null}
                    {!prose && lacksCheckDate(a) ? (
                      <span className="muted"> · {t('notEstablished')}</span>
                    ) : null}
                  </li>
                ))}
              </ul>
            </section>

            <section>
              <h3>{t('keyProjects')}</h3>
              <ul className="stack-list">
                {(energy.keyProjects ?? []).map((pr, i) => (
                  <li key={i}>
                    <strong>{copy(pr.name)}</strong>
                    {template ? ' - ' : ' — '}
                    {copy(pr.status)}
                    {pr.note ? <span className="muted"> · {copy(pr.note)}</span> : null}
                    {!prose && lacksCheckDate(pr) ? (
                      <span className="muted"> · {t('notEstablished')}</span>
                    ) : null}
                  </li>
                ))}
              </ul>
            </section>

            <section>
              <h3>{t('energyDms')}</h3>
              <DecisionMakersList makers={energy.decisionMakers} hideUnestablished={prose} />
            </section>

            <section>
              <h3>{t('sources')}</h3>
              <p className="muted small">
                {(energy.sources ?? country.sources).join(' · ')}
              </p>
            </section>
          </>
        )}

        {tab === 'agro' && (
          <>
            <section>
              {zambia ? (
                <p className="eyebrow">Замбия · 2024</p>
              ) : drc ? (
                <p className="eyebrow">ДР Конго · 2024</p>
              ) : nam ? (
                <p className="eyebrow">Намибия · 2024</p>
              ) : (
                <h3>{t('overview')}</h3>
              )}
              <p className="panel__summary">{copy(agro?.summary)}</p>
              {zambia ? <ZambiaSeriesCharts country={country} charts={ZAMBIA_AGRO_CHARTS} /> : null}
              {drc ? <DrcAgroCharts country={country} /> : null}
              {nam ? <NamAgroCharts country={country} /> : null}
              {template ? <TemplateAgroCharts country={country} /> : null}
              {agro ? (
                <p className="muted small">
                  {t('energyConfidence')}: {conf(agro.confidence)}
                  {agro.note?.trim() && !(prose && !zambiaNote(agro.note, agro.sourceUrl))
                    ? ` · ${prose ? zambiaNote(agro.note, agro.sourceUrl) : agro.note}`
                    : ''}
                  {agro.asOf ? ` · ${agro.asOf}` : ''}
                </p>
              ) : null}
            </section>
            <section>
              <h3>{t('keyFigures')}</h3>
              <dl className="facts">
                <div>
                  <dt>{t('agroCrops')}</dt>
                  <dd>{agro?.crops ?? nd}</dd>
                </div>
                <div>
                  <dt>{t('agroFoodExport')}</dt>
                  <dd>{agro?.foodExport ?? nd}</dd>
                </div>
                <div>
                  <dt>{t('agroFoodImport')}</dt>
                  <dd>{agro?.foodImport ?? nd}</dd>
                </div>
                <div>
                  <dt>{t('agroFertilizers')}</dt>
                  <dd>{agro?.fertilizers ?? nd}</dd>
                </div>
                <div>
                  <dt>{t('agroRisks')}</dt>
                  <dd>{agro?.risks ?? nd}</dd>
                </div>
              </dl>
            </section>
            {(agro?.facts ?? []).some((e) => showFact(e)) ? (
              <section>
                <h3>{t('facts')}</h3>
                <dl className="facts">
                  {agro!.facts.map((e, i) =>
                    showFact(e) ? (
                      <div key={i}>
                        <dt>
                          {e.label}
                          {factAsOf(e) ? ` (${factAsOf(e)})` : ''}
                        </dt>
                        <dd>
                          <FactCite e={e} sourceLabel={t('source')} zambia={prose} hyphen={template} />
                        </dd>
                      </div>
                    ) : null,
                  )}
                </dl>
              </section>
            ) : null}
            <section>
              <h3>{t('decisionMakersAgro')}</h3>
              <DecisionMakersList makers={agro?.decisionMakers} hideUnestablished={prose} />
            </section>
            <section>
              <h3>{t('sources')}</h3>
              <p className="muted small">
                {(agro?.sources ?? country.sources).join(' · ')}
              </p>
            </section>
          </>
        )}

        {tab === 'logistics' && (
          <>
            <section>
              {zambia ? (
                <p className="eyebrow">Замбия · 2024</p>
              ) : drc ? (
                <p className="eyebrow">ДР Конго · 2024</p>
              ) : nam ? (
                <p className="eyebrow">Намибия · 2024</p>
              ) : (
                <h3>{t('overview')}</h3>
              )}
              <p className="panel__summary">{copy(logistics?.summary)}</p>
              {zambia ? <ZambiaLogisticsBrief /> : null}
              {drc ? <DrcLogisticsExtra country={country} /> : null}
              {nam ? <NamLogisticsExtra country={country} /> : null}
              {template ? <TemplateLogisticsExtra country={country} /> : null}
              {logistics ? (
                <p className="muted small">
                  {t('energyConfidence')}: {conf(logistics.confidence)}
                  {logistics.note?.trim() && !(prose && !zambiaNote(logistics.note, logistics.sourceUrl))
                    ? ` · ${prose ? zambiaNote(logistics.note, logistics.sourceUrl) : logistics.note}`
                    : ''}
                  {logistics.asOf ? ` · ${logistics.asOf}` : ''}
                </p>
              ) : null}
            </section>
            <section>
              <h3>{t('logisticsPorts')}</h3>
              <ul className="stack-list">
                {(logistics?.ports?.length
                  ? logistics.ports
                  : [{ name: nd, kind: 'port' as const }]
                ).map((n, i) => (
                  <li key={i}>
                    <strong>{n.name}</strong>
                    {n.note ? <span className="muted">{template ? ' - ' : ' — '}{copy(n.note)}</span> : null}
                    {n.sourceUrl ? (
                      <>
                        {' '}
                        <a
                          className="fact-source"
                          href={n.sourceUrl}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {t('source')}
                        </a>
                      </>
                    ) : null}
                  </li>
                ))}
              </ul>
            </section>
            <section>
              <h3>{t('logisticsCorridors')}</h3>
              <ul className="stack-list">
                {(logistics?.corridors?.length
                  ? logistics.corridors
                  : [{ name: nd, kind: 'corridor' as const }]
                ).map((n, i) => (
                  <li key={i}>
                    <strong>{n.name}</strong>
                    {n.note ? <span className="muted">{template ? ' - ' : ' — '}{copy(n.note)}</span> : null}
                    {n.sourceUrl ? (
                      <>
                        {' '}
                        <a
                          className="fact-source"
                          href={n.sourceUrl}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {t('source')}
                        </a>
                      </>
                    ) : null}
                  </li>
                ))}
              </ul>
            </section>
            <section>
              <h3>{t('logisticsRail')}</h3>
              <ul className="stack-list">
                {(logistics?.rail?.length
                  ? logistics.rail
                  : [{ name: nd, kind: 'rail' as const }]
                ).map((n, i) => (
                  <li key={i}>
                    <strong>{n.name}</strong>
                    {n.note ? <span className="muted">{template ? ' - ' : ' — '}{copy(n.note)}</span> : null}
                  </li>
                ))}
              </ul>
            </section>
            <section>
              <h3>{t('logisticsBottlenecks')}</h3>
              <ul className="stack-list">
                {(logistics?.bottlenecks?.length
                  ? logistics.bottlenecks
                  : [nd]
                ).map((b, i) => (
                  <li key={i}>{b}</li>
                ))}
              </ul>
            </section>
            <section>
              <h3>{t('logisticsMiningOil')}</h3>
              <p>{logistics?.miningOilLink ?? nd}</p>
            </section>
            {(logistics?.facts?.length ?? 0) > 0 ? (
              <section>
                <h3>{t('keyFigures')}</h3>
                <dl className="facts">
                  {logistics!.facts.map((e, i) =>
                    showFact(e) ? (
                      <div key={i}>
                        <dt>
                          {e.label}
                          {factAsOf(e) ? ` (${factAsOf(e)})` : ''}
                        </dt>
                        <dd>
                          <FactCite e={e} sourceLabel={t('source')} zambia={prose} hyphen={template} />
                        </dd>
                      </div>
                    ) : null,
                  )}
                </dl>
              </section>
            ) : null}
            <section>
              <h3>{t('decisionMakersLogistics')}</h3>
              <DecisionMakersList makers={logistics?.decisionMakers} hideUnestablished={prose} />
            </section>
            <section>
              <h3>{t('sources')}</h3>
              <p className="muted small">
                {(logistics?.sources ?? country.sources).join(' · ')}
              </p>
            </section>
          </>
        )}

        {tab === 'currency' && (
          <>
            <section>
              {zambia ? (
                <p className="eyebrow">Замбия · 2025</p>
              ) : drc ? (
                <p className="eyebrow">ДР Конго · 2025</p>
              ) : nam ? (
                <p className="eyebrow">Намибия · 2025</p>
              ) : (
                <h3>{t('currencySummary')}</h3>
              )}
              <p className="panel__summary">{copy(currency?.summary)}</p>
              {currency ? (
                <p className="muted small">
                  {t('energyConfidence')}: {conf(currency.confidence)}
                  {currency.note ? ` · ${currency.note}` : ''}
                  {currency.asOf ? ` · ${currency.asOf}` : ''}
                </p>
              ) : null}
            </section>

            <section>
              <h3>{t('currencyCharts')}</h3>
              {(currency?.series?.length ?? 0) > 0 ? (
                <div className="detailed-brief__charts">
                  {currency!.series.map((s) => (
                    <LineChart
                      key={s.id}
                      series={(() => {
                        const shown = readSeries(country, s.id) ?? s
                        if (!template) return shown
                        return {
                          ...shown,
                          asOf: shown.asOf ? hyphenate(shown.asOf) : shown.asOf,
                          note: shown.note ? hyphenate(shown.note) : shown.note,
                        }
                      })()}
                    />
                  ))}
                </div>
              ) : (
                <p className="muted">
                  {currency?.seriesGap ?? t('currencyGap')}
                </p>
              )}
            </section>

            {(currency?.facts?.length ?? 0) > 0 ? (
              <section>
                <h3>{t('keyFigures')}</h3>
                <dl className="facts">
                  {currency!.facts.map((e, i) => {
                    if (!showFact(e)) return null
                    if (prose && /LCU за 1 USD|Изменение к USD/i.test(e.label)) return null
                    return (
                      <div key={i}>
                        <dt>
                          {e.label}
                          {factAsOf(e) ? ` (${factAsOf(e)})` : ''}
                        </dt>
                        <dd>
                          <FactCite e={e} sourceLabel={t('source')} zambia={prose} hyphen={template} />
                        </dd>
                      </div>
                    )
                  })}
                </dl>
              </section>
            ) : null}

            <section>
              <h3>{t('currencyFactors')}</h3>
              {(currency?.factors?.length ?? 0) > 0 ? (
                <ul className="stack-list">
                  {currency!.factors.map((f, i) =>
                    prose && (arrowDump(f.text) || /PA\.NUS/i.test(f.text)) ? null : (
                    <li key={i}>
                      <strong>{t(fxKindLabel[f.kind])}</strong>
                      <span className="muted"> · {copy(f.years)}</span>
                      <br />
                      <span>{copy(f.text)}</span>
                      {f.sourceUrl ? (
                        <>
                          {' '}
                          <a
                            className="fact-source"
                            href={f.sourceUrl}
                            target="_blank"
                            rel="noreferrer"
                          >
                            {t('source')}
                          </a>
                        </>
                      ) : null}
                    </li>
                    )
                  )}
                </ul>
              ) : (
                <p className="muted small">{nd}</p>
              )}
            </section>

            <section>
              <h3>{t('decisionMakersCurrency')}</h3>
              <DecisionMakersList makers={currency?.decisionMakers} hideUnestablished={prose} />
            </section>

            <section>
              <h3>{t('sources')}</h3>
              <p className="muted small">
                {(currency?.sources ?? country.sources).join(' · ')}
              </p>
            </section>
          </>
        )}
      </div>
    </aside>
  )
}

const ZAMBIA_ENERGY_CHARTS = [
  ['electricity', 'Доступ к электричеству, всё население'],
  ['wdi:TM.VAL.FUEL.ZS.UN', 'Топливо в стоимости товарного импорта'],
  ['wdi:TX.VAL.FUEL.ZS.UN', 'Топливо в стоимости товарного экспорта'],
  ['wdi:EG.FEC.RNEW.ZS', 'ВИЭ в конечном энергопотреблении'],
  ['wdi:NY.GDP.PETR.RT.ZS', 'Нефтяная рента в ВВП'],
] as const

const ZAMBIA_AGRO_CHARTS = [
  ['wdi:NV.AGR.TOTL.ZS', 'Сельское хозяйство, лес и рыба, доля ВВП'],
  ['wdi:AG.CON.FERT.ZS', 'Удобрения, кг на гектар пашни'],
  ['wdi:TX.VAL.FOOD.ZS.UN', 'Продовольствие в товарном экспорте'],
  ['wdi:TM.VAL.FOOD.ZS.UN', 'Продовольствие в товарном импорте'],
  ['wdi:SN.ITK.DEFC.ZS', 'Недоедание'],
] as const

function ZambiaSeriesCharts({
  country,
  charts,
}: {
  country: CountryProfile
  charts: readonly (readonly [string, string])[]
}) {
  return (
    <div className="detailed-brief__charts">
      {charts.map(([id, label]) => {
        const series = readSeries(country, id)
        if (!series || series.points.length < 2) return null
        return (
          <LineChart
            key={id}
            series={{ ...series, label }}
            cite="Всемирный банк"
          />
        )
      })}
    </div>
  )
}

function ZambiaEnergyBrief({ country }: { country: CountryProfile }) {
  const rural = {
    id: 'electricityRural',
    label: 'Доступ к электричеству, село',
    unit: '%',
    points: [
      { year: 2021, value: 14.5 },
      { year: 2022, value: 15 },
      { year: 2023, value: 17.6 },
      { year: 2024, value: 31.3 },
    ],
    asOf: '2021–2024',
    sourceUrl: 'https://data.worldbank.org/indicator/EG.ELC.ACCS.RU.ZS',
  }
  return (
    <>
      <p>
        К июню 2026 года установленная мощность — 4 542,71 МВт. В 2025 году сетевые станции отпустили 14 560,23 ГВт·ч,
        на 7,32% больше пересмотренного 2024 года. Добыча потребила 9 785,37 ГВт·ч, 63,3% потребления без потерь. Резкий
        рост строки добычи требует проверки сопоставимости охвата и не говорит о темпе выпуска меди.
      </p>
      <table className="dossier__table">
        <caption>Мощность на конец периода и потоки за год. Совет по регулированию энергетики, 2025.</caption>
        <thead>
          <tr>
            <th>Показатель</th>
            <th>2024</th>
            <th>2025</th>
            <th>Изменение</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Мощность всех установок, МВт</td>
            <td>3 885,86</td>
            <td>4 107,86</td>
            <td>+5,72%</td>
          </tr>
          <tr>
            <td>Отпуск в сеть, ГВт·ч</td>
            <td>13 566,52</td>
            <td>14 560,23</td>
            <td>+7,32%</td>
          </tr>
          <tr>
            <td>Импорт ZESCO, ГВт·ч</td>
            <td>2 467,02</td>
            <td>2 119,70</td>
            <td>−14,08%</td>
          </tr>
          <tr>
            <td>Экспорт ZESCO, ГВт·ч</td>
            <td>2 555,24</td>
            <td>1 690,98</td>
            <td>−33,82%</td>
          </tr>
        </tbody>
      </table>
      <p>
        Полезный объём Карибы на 31 декабря вырос с 1,93% до 5,28%. Это общее водохранилище с Зимбабве. В 2025 году
        ZESCO ввезла на 428,72 ГВт·ч больше, чем вывезла. За первое полугодие 2026 года она уже была нетто-экспортёром.
        Доказанных запасов сырой нефти регулятор не приводит. INDENI описывается как импорт, хранение и сбыт, а не как
        действующая переработка.
      </p>
      <p>
        В 2024 году электричество было у 80,3% горожан и 31,3% сельских жителей. Разрыв — 49 п. п. Это охват населения,
        а не длительность перерывов. У ZESCO за 2025 год средняя длительность перерывов на абонента — 184 часа при цели
        до 27 часов, число перерывов — 11 при цели до 5. На конкретной линии цифры другие.
      </p>
      <p className="muted small">
        Источник: Совет по регулированию энергетики, таблицы 3-5, 3-6 и 3-7, 2025, и отчёт за I полугодие 2026 года.
        Zambezi River Authority, 31 декабря. ZESCO, отчёт 2025 года, страница 21. Всемирный банк, доступ к электричеству,
        2024.
      </p>
      <ZambiaSeriesCharts country={country} charts={ZAMBIA_ENERGY_CHARTS} />
      <LineChart series={rural} cite="Всемирный банк, 2024" />
      <p>
        Нефтяная рента в ВВП за 2018–2021 годы равна нулю с точностью до десятой. Это не заменяет геологические данные.
      </p>
    </>
  )
}

function ZambiaPovertyCharts({ country }: { country: CountryProfile }) {
  const day = readSeries(country, 'wdi:SI.POV.DDAY')
  const national = readSeries(country, 'wdi:SI.POV.NAHC')
  return (
    <section>
      <h3>Два обследования бедности</h3>
      <p>Между 2015 и 2022 годами годовой точки нет.</p>
      {day ? (
        <BarChart
          title="3,00 доллара в день"
          bars={day.points.map((point) => ({ name: String(point.year), pct: point.value }))}
          asOf="2015 и 2022"
          scale="share"
          cite="Всемирный банк, 2022"
        />
      ) : null}
      {national ? (
        <BarChart
          title="Национальная линия"
          bars={national.points.map((point) => ({ name: String(point.year), pct: point.value }))}
          asOf="2015 и 2022"
          scale="share"
          cite="Всемирный банк, 2022"
        />
      ) : null}
    </section>
  )
}

function ZambiaLogisticsBrief() {
  return (
    <>
      <p>
        За январь–октябрь 2026 года на автомобильный транспорт пришлось 95,8% стоимости вывоза и 51,2% стоимости ввоза.
        Железная дорога — 1,0% и 0,7%. Воздух — 2,1% и 4,1%. Прочий и смешанный транспорт — 1,1% вывоза и 44,0% ввоза по
        стоимости. Доли по массе другие: у вывоза автомобиль — 80,3% массы, у ввоза прочий транспорт — 47,6% массы.
        Тарифа и срока по конкретному маршруту в этих таблицах нет. Индекс логистики 2,53 относится к 2018 году и
        остаётся исторической оценкой.
      </p>
      <p className="muted small">Источник: ZamStats, таблицы 8 и 9, ноябрь 2026. Всемирный банк, индекс логистики, 2018.</p>
    </>
  )
}

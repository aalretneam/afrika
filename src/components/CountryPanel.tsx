import type { CountryProfile, EconomyFact, MapTab } from '../types'
import { confidenceLabel, formatUsdMillion } from '../data'
import { useLocale } from '../i18n/LocaleContext'
import { countryDisplayName } from '../lib/metrics'
import type { MessageKey } from '../i18n/messages'

interface Props {
  country: CountryProfile | null
  tab: MapTab
  onClose: () => void
  onPrint?: (country: CountryProfile) => void
  onAddCompare?: (country: CountryProfile) => void
  compareMode?: boolean
  watched?: boolean
  onToggleWatch?: (country: CountryProfile) => void
}

function factAsOf(e: EconomyFact): string | undefined {
  return e.asOf || e.year
}

function FactCite({ e, sourceLabel }: { e: EconomyFact; sourceLabel: string }) {
  return (
    <>
      {e.value}
      {e.note ? <span className="muted"> — {e.note}</span> : null}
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
    </>
  )
}

export function CountryPanel({
  country,
  tab,
  onClose,
  onPrint,
  onAddCompare,
  compareMode = false,
  watched = false,
  onToggleWatch,
}: Props) {
  const { locale, t } = useLocale()
  if (!country) return null

  const tabEyebrow: Record<MapTab, MessageKey> = {
    trade: 'panelTrade',
    vts: 'panelVts',
    energy: 'panelEnergy',
  }

  const coopTrade = (country.cooperationTop5 ?? []).filter(
    (p) => p.kind === 'trade' || p.kind === 'both',
  )
  const coopVts = (country.cooperationTop5 ?? []).filter(
    (p) => p.kind === 'defense' || p.kind === 'both',
  )
  const energy = country.energy
  const conf = (c: string) => confidenceLabel(c, locale)
  const nd = t('noData')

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
          {locale === 'en' ? (
            <p className="muted small">{t('dataRuNote')}</p>
          ) : null}
          <div className="panel__tools">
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
                {t('onePagerPdf')}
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
          </div>
        </div>
        <button type="button" className="panel__close" onClick={onClose} aria-label={t('close')}>
          ×
        </button>
      </header>

      <div className="panel__body">
        {(country.interestingFacts?.length ?? 0) > 0 && (
          <section className="panel__facts-highlight">
            <h3>{t('facts')}</h3>
            <dl className="facts">
              {country.interestingFacts!.map((e, i) => (
                <div key={i}>
                  <dt>
                    {e.label}
                    {factAsOf(e) ? ` (${factAsOf(e)})` : ''}
                  </dt>
                  <dd>
                    <FactCite e={e} sourceLabel={t('source')} />
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        {tab === 'trade' && (
          <>
            <section>
              <h3>{t('economy')}</h3>
              <dl className="facts">
                {country.economy.map((e, i) => (
                  <div key={i}>
                    <dt>
                      {e.label}
                      {factAsOf(e) ? ` (${factAsOf(e)})` : ''}
                    </dt>
                    <dd>
                      <FactCite e={e} sourceLabel={t('source')} />
                    </dd>
                  </div>
                ))}
              </dl>
            </section>

            <section>
              <h3>{t('exportImport')}</h3>
              <ul className="stack-list">
                {country.trade.map((row, i) => (
                  <li key={i}>
                    <strong>{row.role === 'export' ? t('export') : t('import')}</strong>
                    {row.year ? ` · ${row.year}` : ''}: {row.partners}
                    {row.goods ? (
                      <>
                        <br />
                        <span className="muted">
                          {t('goods')}: {row.goods}
                        </span>
                      </>
                    ) : null}
                    {row.note ? (
                      <>
                        <br />
                        <span className="muted">
                          {t('caveat')}: {row.note}
                        </span>
                      </>
                    ) : null}
                  </li>
                ))}
              </ul>
            </section>

            <section>
              <h3>{t('top5Trade')}</h3>
              <p className="muted small">
                {t('top5TradeHint')}
              </p>
              <ul className="stack-list coop-list">
                {(coopTrade.length ? coopTrade : country.cooperationTop5 ?? []).map((p) => (
                  <li key={`t-${p.rank}-${p.country}`}>
                    <strong>
                      {p.rank}. {p.country}
                    </strong>
                    <span className="chip">{t('confShort')} {conf(p.confidence)}</span>
                    {p.year ? <span className="muted"> · {p.year}</span> : null}
                    <br />
                    <span className="muted">
                      {t('export')}: {p.exportValue ?? nd}
                      {' · '}
                      {t('import')}: {p.importValue ?? nd}
                    </span>
                    <br />
                    <span className="muted">
                      {t('turnover')}: {p.turnover ?? nd}
                      {p.tradeGoods ? ` · {t('goods')}: ${p.tradeGoods}` : ''}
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
              <h3>{t('sources')}</h3>
              <p className="muted small">{country.sources.join(' · ')}</p>
            </section>
          </>
        )}

        {tab === 'vts' && (
          <>
            <section>
              <h3>{t('defenseBudget')}</h3>
              <div className="budget-bars">
                {country.defenseBudget.map((b) => {
                  const max = Math.max(
                    ...country.defenseBudget.map((x) => x.usdMillion ?? 0),
                    1,
                  )
                  const pct = b.usdMillion != null ? (b.usdMillion / max) * 100 : 0
                  return (
                    <div key={b.year} className="budget-row">
                      <span className="budget-year">{b.year}</span>
                      <div className="budget-track">
                        <div
                          className={`budget-fill${b.usdMillion == null ? ' is-empty' : ''}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="budget-val">
                        {formatUsdMillion(b.usdMillion, locale)}
                        {b.pctGdp != null ? ` · ${b.pctGdp}% ВВП` : ''}
                      </span>
                    </div>
                  )
                })}
              </div>
              {country.defenseBudget.some((b) => b.note || b.sourceUrl) && (
                <p className="muted small">
                  {country.defenseBudget
                    .filter((b) => b.note || b.sourceUrl)
                    .map((b) => {
                      const bits = [`${b.year}: ${b.note ?? ''}`.trim()]
                      return bits[0]
                    })
                    .join(' · ')}
                  {country.defenseBudget.some((b) => b.sourceUrl) ? (
                    <>
                      {' · '}
                      <a
                        className="fact-source"
                        href={
                          country.defenseBudget.find((b) => b.sourceUrl)?.sourceUrl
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
                    <strong>{s.country}</strong> — {s.items}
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
              <ul className="stack-list">
                {country.decisionMakers.map((d, i) => (
                  <li key={i}>
                    <strong>{d.name}</strong> — {d.role}
                    <span className="chip">{t('confShort')} {conf(d.confidence)}</span>
                    {d.note ? <span className="muted"> · {d.note}</span> : null}
                    {d.sourceUrl ? (
                      <>
                        {' '}
                        <a
                          className="fact-source"
                          href={d.sourceUrl}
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
                      <strong>{ch.channel}</strong> — {ch.when}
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
                    <li key={i}>{f}</li>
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
              <h3>{t('overview')}</h3>
              <p className="panel__summary">{energy.summary}</p>
              <p className="muted small">
                {t('energyConfidence')}: {conf(energy.confidence)}
                {energy.note ? ` · ${energy.note}` : ''}
              </p>
            </section>

            <section>
              <h3>{t('oilGasReserves')}</h3>
              <dl className="facts">
                <div>
                  <dt>{t('oilProduction')}</dt>
                  <dd>{energy.oilProduction ?? nd}</dd>
                </div>
                <div>
                  <dt>{t('gasProduction')}</dt>
                  <dd>{energy.gasProduction ?? nd}</dd>
                </div>
                <div>
                  <dt>{t('reserves')}</dt>
                  <dd>{energy.reserves ?? nd}</dd>
                </div>
                <div>
                  <dt>{t('exploration')}</dt>
                  <dd>{energy.exploration ?? nd}</dd>
                </div>
                <div>
                  <dt>{t('exportShare')}</dt>
                  <dd>{energy.exportShare ?? nd}</dd>
                </div>
              </dl>
            </section>

            <section>
              <h3>{t('mineralsPower')}</h3>
              <dl className="facts">
                <div>
                  <dt>{t('minerals')}</dt>
                  <dd>{energy.minerals ?? nd}</dd>
                </div>
                <div>
                  <dt>{t('electricity')}</dt>
                  <dd>{energy.electricity ?? nd}</dd>
                </div>
                <div>
                  <dt>{t('infrastructure')}</dt>
                  <dd>{energy.infrastructure ?? nd}</dd>
                </div>
              </dl>
            </section>

            {(energy.facts?.length ?? 0) > 0 && (
              <section>
                <h3>{t('keyFigures')}</h3>
                <dl className="facts">
                  {energy.facts.map((e, i) => (
                    <div key={i}>
                      <dt>
                        {e.label}
                        {factAsOf(e) ? ` (${factAsOf(e)})` : ''}
                      </dt>
                      <dd>
                        <FactCite e={e} sourceLabel={t('source')} />
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}

            <section>
              <h3>{t('buyers')}</h3>
              <ul className="stack-list">
                {(energy.buyers ?? []).map((a, i) => (
                  <li key={i}>
                    <strong>{a.name}</strong> — {a.role}
                    {a.confidence ? (
                      <span className="chip">{t('confShort')} {conf(a.confidence)}</span>
                    ) : null}
                    {a.note ? <span className="muted"> · {a.note}</span> : null}
                  </li>
                ))}
              </ul>
            </section>

            <section>
              <h3>{t('energySuppliers')}</h3>
              <ul className="stack-list">
                {(energy.suppliers ?? []).map((a, i) => (
                  <li key={i}>
                    <strong>{a.name}</strong> — {a.role}
                    {a.confidence ? (
                      <span className="chip">{t('confShort')} {conf(a.confidence)}</span>
                    ) : null}
                    {a.note ? <span className="muted"> · {a.note}</span> : null}
                  </li>
                ))}
              </ul>
            </section>

            <section>
              <h3>{t('keyProjects')}</h3>
              <ul className="stack-list">
                {(energy.keyProjects ?? []).map((pr, i) => (
                  <li key={i}>
                    <strong>{pr.name}</strong> — {pr.status}
                    {pr.note ? <span className="muted"> · {pr.note}</span> : null}
                  </li>
                ))}
              </ul>
            </section>

            <section>
              <h3>{t('energyDms')}</h3>
              <ul className="stack-list">
                {(energy.decisionMakers ?? []).map((d, i) => (
                  <li key={i}>
                    <strong>{d.name}</strong> — {d.role}
                    <span className="chip">{t('confShort')} {conf(d.confidence)}</span>
                    {d.note ? <span className="muted"> · {d.note}</span> : null}
                  </li>
                ))}
              </ul>
            </section>

            <section>
              <h3>{t('sources')}</h3>
              <p className="muted small">
                {(energy.sources ?? country.sources).join(' · ')}
              </p>
            </section>
          </>
        )}
      </div>
    </aside>
  )
}

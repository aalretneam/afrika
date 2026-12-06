import type { CountryProfile, EconomyFact, MapTab } from '../types'
import { confidenceLabel, formatUsdMillion } from '../data'

interface Props {
  country: CountryProfile | null
  tab: MapTab
  onClose: () => void
  onPrint?: (country: CountryProfile) => void
  onAddCompare?: (country: CountryProfile) => void
  compareMode?: boolean
}

function factAsOf(e: EconomyFact): string | undefined {
  return e.asOf || e.year
}

function FactCite({ e }: { e: EconomyFact }) {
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
            источник
          </a>
        </>
      ) : null}
    </>
  )
}

const TAB_EYEBROW: Record<MapTab, string> = {
  trade: 'Вкладка · Торговля',
  vts: 'Вкладка · ВТС',
  energy: 'Вкладка · Энергетика',
}

export function CountryPanel({
  country,
  tab,
  onClose,
  onPrint,
  onAddCompare,
  compareMode = false,
}: Props) {
  if (!country) return null

  const coopTrade = (country.cooperationTop5 ?? []).filter(
    (p) => p.kind === 'trade' || p.kind === 'both',
  )
  const coopVts = (country.cooperationTop5 ?? []).filter(
    (p) => p.kind === 'defense' || p.kind === 'both',
  )
  const energy = country.energy

  return (
    <aside className="panel no-print" aria-modal="true" role="dialog">
      <header className="panel__header">
        <div>
          <p className="eyebrow">
            {TAB_EYEBROW[tab]}
            {' · Африка'}
          </p>
          <h2>{country.nameRu}</h2>
          <p className="panel__en">{country.nameEn}</p>
          <div className="panel__tools">
            {onPrint ? (
              <button
                type="button"
                className="btn btn--small"
                onClick={() => onPrint(country)}
              >
                One-pager PDF
              </button>
            ) : null}
            {onAddCompare ? (
              <button
                type="button"
                className="btn btn--small btn--ghost"
                onClick={() => onAddCompare(country)}
              >
                {compareMode ? 'В сравнение' : 'Сравнить'}
              </button>
            ) : null}
          </div>
        </div>
        <button type="button" className="panel__close" onClick={onClose} aria-label="Закрыть">
          ×
        </button>
      </header>

      <div className="panel__body">
        {(country.interestingFacts?.length ?? 0) > 0 && (
          <section className="panel__facts-highlight">
            <h3>Интересные факты</h3>
            <dl className="facts">
              {country.interestingFacts!.map((e, i) => (
                <div key={i}>
                  <dt>
                    {e.label}
                    {factAsOf(e) ? ` (${factAsOf(e)})` : ''}
                  </dt>
                  <dd>
                    <FactCite e={e} />
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        {tab === 'trade' && (
          <>
            <section>
              <h3>Экономика (контекст торговли)</h3>
              <dl className="facts">
                {country.economy.map((e, i) => (
                  <div key={i}>
                    <dt>
                      {e.label}
                      {factAsOf(e) ? ` (${factAsOf(e)})` : ''}
                    </dt>
                    <dd>
                      <FactCite e={e} />
                    </dd>
                  </div>
                ))}
              </dl>
            </section>

            <section>
              <h3>Экспорт / импорт</h3>
              <ul className="stack-list">
                {country.trade.map((t, i) => (
                  <li key={i}>
                    <strong>{t.role === 'export' ? 'Экспорт' : 'Импорт'}</strong>
                    {t.year ? ` · ${t.year}` : ''}: {t.partners}
                    {t.goods ? (
                      <>
                        <br />
                        <span className="muted">Товары: {t.goods}</span>
                      </>
                    ) : null}
                    {t.note ? (
                      <>
                        <br />
                        <span className="muted">с оговоркой: {t.note}</span>
                      </>
                    ) : null}
                  </li>
                ))}
              </ul>
            </section>

            <section>
              <h3>Топ‑5 партнёров (торговля)</h3>
              <p className="muted small">
                Оборот, экспорт, импорт и товары — где есть открытые данные.
              </p>
              <ul className="stack-list coop-list">
                {(coopTrade.length ? coopTrade : country.cooperationTop5 ?? []).map((p) => (
                  <li key={`t-${p.rank}-${p.country}`}>
                    <strong>
                      {p.rank}. {p.country}
                    </strong>
                    <span className="chip">дост. {confidenceLabel(p.confidence)}</span>
                    {p.year ? <span className="muted"> · {p.year}</span> : null}
                    <br />
                    <span className="muted">
                      Экспорт: {p.exportValue ?? 'нет данных'}
                      {' · '}
                      Импорт: {p.importValue ?? 'нет данных'}
                    </span>
                    <br />
                    <span className="muted">
                      Оборот: {p.turnover ?? 'нет данных'}
                      {p.tradeGoods ? ` · Товары: ${p.tradeGoods}` : ''}
                    </span>
                    {p.note ? (
                      <>
                        <br />
                        <span className="muted">с оговоркой: {p.note}</span>
                      </>
                    ) : null}
                  </li>
                ))}
              </ul>
            </section>

            <section>
              <h3>Источники</h3>
              <p className="muted small">{country.sources.join(' · ')}</p>
            </section>
          </>
        )}

        {tab === 'vts' && (
          <>
            <section>
              <h3>Бюджет обороны</h3>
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
                        {formatUsdMillion(b.usdMillion)}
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
                        источник milex
                      </a>
                    </>
                  ) : null}
                </p>
              )}
            </section>

            <section>
              <h3>Поставщики военной продукции</h3>
              <ul className="stack-list">
                {country.suppliers.map((s, i) => (
                  <li key={i}>
                    <strong>{s.country}</strong> — {s.items}
                    <span className="chip">дост. {confidenceLabel(s.confidence)}</span>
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
                          источник
                        </a>
                      </>
                    ) : null}
                  </li>
                ))}
              </ul>
            </section>

            <section>
              <h3>Топ‑5 партнёров (ВТС)</h3>
              <ul className="stack-list coop-list">
                {(coopVts.length ? coopVts : country.cooperationTop5 ?? []).map((p) => (
                  <li key={`v-${p.rank}-${p.country}`}>
                    <strong>
                      {p.rank}. {p.country}
                    </strong>
                    <span className="chip">
                      {p.kind === 'both' ? 'торговля+ВТС' : p.kind === 'defense' ? 'ВТС' : 'торговля'}
                    </span>
                    <span className="chip">дост. {confidenceLabel(p.confidence)}</span>
                    <br />
                    <span>
                      Военная продукция: {p.militaryProducts ?? 'нет данных'}
                    </span>
                    {p.note ? (
                      <>
                        <br />
                        <span className="muted">с оговоркой: {p.note}</span>
                      </>
                    ) : null}
                  </li>
                ))}
              </ul>
            </section>

            <section>
              <h3>ЛПР / структуры ВТС</h3>
              <ul className="stack-list">
                {country.decisionMakers.map((d, i) => (
                  <li key={i}>
                    <strong>{d.name}</strong> — {d.role}
                    <span className="chip">дост. {confidenceLabel(d.confidence)}</span>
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
                          источник
                        </a>
                      </>
                    ) : null}
                  </li>
                ))}
              </ul>
            </section>

            {(country.agreements?.length ?? 0) > 0 && (
              <section>
                <h3>Соглашения / режимы</h3>
                <ul className="stack-list">
                  {country.agreements.map((a, i) => (
                    <li key={i}>
                      <strong>{a.title}</strong>
                      {a.year ? <span className="muted"> · {a.year}</span> : null}
                      {a.parties ? <span className="muted"> · {a.parties}</span> : null}
                      <br />
                      <span>{a.status}</span>
                      <span className="chip">дост. {confidenceLabel(a.confidence)}</span>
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
                            источник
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
                <h3>Потребности рынка</h3>
                <ul className="stack-list">
                  {country.marketNeeds!.map((n) => (
                    <li key={n.rank}>
                      <strong>
                        {n.rank}. {n.need}
                      </strong>
                      <span className="chip">дост. {confidenceLabel(n.confidence)}</span>
                      <br />
                      <span className="muted">{n.why}</span>
                      {n.basis ? (
                        <>
                          <br />
                          <span className="muted">опора: {n.basis}</span>
                        </>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {(country.marketChannels?.length ?? 0) > 0 && (
              <section>
                <h3>Каналы входа</h3>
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
                <h3>Red flags</h3>
                <ul className="stack-list">
                  {country.redFlags!.map((f, i) => (
                    <li key={i}>{f}</li>
                  ))}
                </ul>
              </section>
            )}

            {(country.caveats?.length ?? 0) > 0 && (
              <section>
                <h3>Оговорки</h3>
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
              <h3>Источники</h3>
              <p className="muted small">{country.sources.join(' · ')}</p>
            </section>
          </>
        )}

        {tab === 'energy' && energy && (
          <>
            <section>
              <h3>Обзор</h3>
              <p className="panel__summary">{energy.summary}</p>
              <p className="muted small">
                Достоверность блока: {confidenceLabel(energy.confidence)}
                {energy.note ? ` · ${energy.note}` : ''}
              </p>
            </section>

            <section>
              <h3>Нефть, газ, запасы, ГРР</h3>
              <dl className="facts">
                <div>
                  <dt>Добыча нефти</dt>
                  <dd>{energy.oilProduction ?? 'нет данных'}</dd>
                </div>
                <div>
                  <dt>Добыча газа</dt>
                  <dd>{energy.gasProduction ?? 'нет данных'}</dd>
                </div>
                <div>
                  <dt>Запасы</dt>
                  <dd>{energy.reserves ?? 'нет данных'}</dd>
                </div>
                <div>
                  <dt>Геологоразведка</dt>
                  <dd>{energy.exploration ?? 'нет данных'}</dd>
                </div>
                <div>
                  <dt>Доля в экспорте / импорт топлива</dt>
                  <dd>{energy.exportShare ?? 'нет данных'}</dd>
                </div>
              </dl>
            </section>

            <section>
              <h3>Минералы и электроэнергия</h3>
              <dl className="facts">
                <div>
                  <dt>Минералы (в т.ч. энергопереход)</dt>
                  <dd>{energy.minerals ?? 'нет данных'}</dd>
                </div>
                <div>
                  <dt>Электроэнергия</dt>
                  <dd>{energy.electricity ?? 'нет данных'}</dd>
                </div>
                <div>
                  <dt>Инфраструктура (ТП / СПГ / порты)</dt>
                  <dd>{energy.infrastructure ?? 'нет данных'}</dd>
                </div>
              </dl>
            </section>

            {(energy.facts?.length ?? 0) > 0 && (
              <section>
                <h3>Ключевые цифры</h3>
                <dl className="facts">
                  {energy.facts.map((e, i) => (
                    <div key={i}>
                      <dt>
                        {e.label}
                        {factAsOf(e) ? ` (${factAsOf(e)})` : ''}
                      </dt>
                      <dd>
                        <FactCite e={e} />
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}

            <section>
              <h3>Покупатели</h3>
              <ul className="stack-list">
                {(energy.buyers ?? []).map((a, i) => (
                  <li key={i}>
                    <strong>{a.name}</strong> — {a.role}
                    {a.confidence ? (
                      <span className="chip">дост. {confidenceLabel(a.confidence)}</span>
                    ) : null}
                    {a.note ? <span className="muted"> · {a.note}</span> : null}
                  </li>
                ))}
              </ul>
            </section>

            <section>
              <h3>Поставщики / операторы</h3>
              <ul className="stack-list">
                {(energy.suppliers ?? []).map((a, i) => (
                  <li key={i}>
                    <strong>{a.name}</strong> — {a.role}
                    {a.confidence ? (
                      <span className="chip">дост. {confidenceLabel(a.confidence)}</span>
                    ) : null}
                    {a.note ? <span className="muted"> · {a.note}</span> : null}
                  </li>
                ))}
              </ul>
            </section>

            <section>
              <h3>Ключевые проекты</h3>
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
              <h3>ЛПР в энергетике</h3>
              <ul className="stack-list">
                {(energy.decisionMakers ?? []).map((d, i) => (
                  <li key={i}>
                    <strong>{d.name}</strong> — {d.role}
                    <span className="chip">дост. {confidenceLabel(d.confidence)}</span>
                    {d.note ? <span className="muted"> · {d.note}</span> : null}
                  </li>
                ))}
              </ul>
            </section>

            <section>
              <h3>Источники</h3>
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

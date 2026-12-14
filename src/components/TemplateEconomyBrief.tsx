import type { ReactNode } from 'react'
import { TEMPLATE_ISSUE_LABEL } from '../content/templateCountries'
import {
  ND,
  fmtCompactUsd,
  fmtPct,
  hyphenate,
  observed,
  roleNameClashes,
  seriesConflict,
  topExportShare,
  topPartner,
} from '../lib/templateText'
import type { CountryProfile, DecisionMaker } from '../types'
import { ObservedLines } from './TemplateCharts'

function Source({ children }: { children: ReactNode }) {
  return <p className="muted small">Источник: {children}</p>
}

function people(makers: DecisionMaker[] | undefined): DecisionMaker[] {
  return (makers ?? []).filter((maker) => maker.name?.trim())
}

const OPEN_CHARTS = [
  { id: 'gdpUsd', label: 'ВВП, текущие доллары', cite: 'Всемирный банк' },
  { id: 'wdi:NY.GDP.MKTP.KD.ZG', label: 'Реальный рост ВВП', cite: 'Всемирный банк' },
  { id: 'population', label: 'Население', cite: 'ООН, World Population Prospects' },
  { id: 'milex', label: 'Военные расходы, оценка', cite: 'SIPRI via WDI' },
  { id: 'fxUsd', label: 'Курс к доллару', cite: 'МВФ, через Всемирный банк' },
  { id: 'wdi:FI.RES.TOTL.CD', label: 'Резервы', cite: 'МВФ, через Всемирный банк' },
  { id: 'wdi:GC.DOD.TOTL.GD.ZS', label: 'Долг сектора госуправления, % ВВП', cite: 'МВФ, через Всемирный банк' },
] as const

/** Подробный выпуск: экономика и военно-техническое сотрудничество. Не платный PDF. */
export function TemplateEconomyBrief({ country }: { country: CountryProfile }) {
  const gdp = observed(country, 'gdpUsd')
  const growth = observed(country, 'wdi:NY.GDP.MKTP.KD.ZG')
  const electricity = observed(country, 'electricity')
  const milex = observed(country, 'milex')
  const buyer = topPartner(country, 'export')
  const share = topExportShare(country)
  const clashes = roleNameClashes(country.decisionMakers)
  const named = people(country.decisionMakers)
  const flags = [...(country.redFlags ?? []), ...(country.caveats ?? [])]

  return (
    <article className="one-pager__sheet detailed-brief__sheet template-sheet">
      <header className="one-pager__header">
        <p className="eyebrow">
          {country.nameRu} · {TEMPLATE_ISSUE_LABEL}
        </p>
        <h1>Экономика и риски {country.nameRu}</h1>
        <p>
          Итог ряда, ассигнование закона и прогноз здесь не смешиваются. Закона о бюджете в этой сборке нет, поэтому
          ассигнование и касса - {ND}. Прогноз на следующий год не подставляется.
        </p>
      </header>

      <section>
        <h2>Три изменения, влияющие на решение</h2>
        <table className="dossier__table">
          <thead>
            <tr>
              <th>Наблюдение</th>
              <th>Что изменилось</th>
              <th>Практическое значение</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>ВВП</td>
              <td>
                {gdp
                  ? `${gdp.year}: ${fmtCompactUsd(gdp.value)}.${gdp.prev ? ` Предыдущая точка, ${gdp.prev.year}: ${fmtCompactUsd(gdp.prev.value)}.` : ''} Это две точки ряда, не прогноз.`
                  : ND}
              </td>
              <td>Не заменять эту запись другим винтажом, если он не назван отдельно.</td>
            </tr>
            <tr>
              <td>Реальный рост</td>
              <td>
                {growth
                  ? `${growth.year}: ${fmtPct(growth.value)}. Итог ряда.`
                  : `Ряда нет. ${ND}.`}
              </td>
              <td>Не вычислять рост из номинального ВВП.</td>
            </tr>
            <tr>
              <td>Оборона и оплата</td>
              <td>
                {milex
                  ? `Оценка SIPRI за ${milex.year} год - ${fmtCompactUsd(milex.value)}.${milex.prev ? ` Предыдущая точка, ${milex.prev.year}: ${fmtCompactUsd(milex.prev.value)}.` : ''} Закон и касса - ${ND}.`
                  : ND}
              </td>
              <td>Оценку расхода не считать обещанием оплаты.</td>
            </tr>
          </tbody>
        </table>
        <Source>
          {gdp?.sourceUrl ? <a href={gdp.sourceUrl}>Всемирный банк, ВВП</a> : 'Всемирный банк, ВВП'}.{' '}
          <a href="https://www.sipri.org/databases/milex">SIPRI</a>.
        </Source>
      </section>

      <section>
        <h2>Как сопоставлять цифры</h2>
        <p>
          Срез на {TEMPLATE_ISSUE_LABEL}. Итог уже опубликованного ряда, ассигнование закона и прогноз подписаны разными
          словами. Ассигнование и касса для {country.nameRu} в этой сборке - {ND}. Долларовые ряды приведены так, как
          опубликованы: курс пересчёта не применялся.
        </p>
        {seriesConflict(country, 'gdpUsd') ? <p>{seriesConflict(country, 'gdpUsd')}</p> : null}
        {seriesConflict(country, 'milex') ? <p>{seriesConflict(country, 'milex')}</p> : null}
      </section>

      <section>
        <h2>Масштаб экономики</h2>
        <p>
          {gdp
            ? `Последняя точка ВВП - ${gdp.year} год, ${fmtCompactUsd(gdp.value)}, запись уже в долларах.`
            : `ВВП: ${ND}.`}{' '}
          {growth ? `Реальный рост ${growth.year} года - ${fmtPct(growth.value)}.` : `Реальный рост: ${ND}.`}{' '}
          {electricity
            ? `Доступ к электричеству в ${electricity.year} году - ${fmtPct(electricity.value)} населения.`
            : `Доступ к электричеству: ${ND}.`}{' '}
          Полные ряды - на графиках. Те же точки списком под графиком не повторяются.
        </p>
        <ObservedLines country={country} items={OPEN_CHARTS.filter((item) => item.id === 'gdpUsd' || item.id === 'wdi:NY.GDP.MKTP.KD.ZG' || item.id === 'population')} />
      </section>

      <section>
        <h2>Оборона в государственных расходах</h2>
        <p>
          {milex
            ? `График ниже - оценка SIPRI, не закон о бюджете и не касса. Последняя точка: ${milex.year}, ${fmtCompactUsd(milex.value)}.`
            : `Оценка военных расходов: ${ND}.`}{' '}
          Доля в расходах бюджета по закону - {ND}.
        </p>
        <ObservedLines country={country} items={OPEN_CHARTS.filter((item) => item.id === 'milex')} />
        <Source>
          <a href="https://www.sipri.org/databases/milex">SIPRI Military Expenditure Database</a>
          {milex?.sourceUrl ? (
            <>
              {' '}
              и <a href={milex.sourceUrl}>ряд Всемирного банка</a>
            </>
          ) : null}
          .
        </Source>
      </section>

      <section>
        <h2>Военно-техническое сотрудничество</h2>
        <p>
          Общая сумма контрактов не установлена: {ND}. Ниже только записи карточки. Они не складываются с оценкой SIPRI.
        </p>
        {country.suppliers.length ? (
          <table className="dossier__table">
            <thead>
              <tr>
                <th>Поставщик</th>
                <th>Что записано</th>
                <th>Период</th>
              </tr>
            </thead>
            <tbody>
              {country.suppliers.map((item) => (
                <tr key={`${item.country}-${item.items}`}>
                  <td>{hyphenate(item.country)}</td>
                  <td>{hyphenate(item.items)}</td>
                  <td>{item.asOf ? hyphenate(item.asOf) : ND}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p>Поставщики: {ND}.</p>
        )}
        {country.products.length ? (
          <p>Номенклатура на карточке: {country.products.map(hyphenate).join('; ')}.</p>
        ) : (
          <p>Номенклатура: {ND}.</p>
        )}
        {country.agreements.length ? (
          <ul>
            {country.agreements.map((item) => (
              <li key={item.title}>
                {hyphenate(item.title)}
                {item.year ? `, ${hyphenate(item.year)}` : ''}. Статус записи: {hyphenate(item.status)}.
                {item.note ? ` ${hyphenate(item.note)}.` : ''}
                {item.sourceUrl ? (
                  <>
                    {' '}
                    <a href={item.sourceUrl}>Источник</a>
                  </>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <p>Соглашения: {ND}.</p>
        )}
        <Source>
          Записи карточки страны
          {country.suppliers.some((item) => item.sourceUrl) ? (
            <>
              {' '}
              и{' '}
              <a href="https://www.sipri.org/databases/armstransfers">SIPRI, передачи вооружений</a>
            </>
          ) : null}
          .
        </Source>
      </section>

      <section>
        <h2>Торговля, резервы и валюта</h2>
        <p>
          {buyer
            ? `Крупнейший покупатель в срезе BACI ${buyer.year ?? ND} - ${buyer.name}, ${fmtPct(buyer.pct)}.`
            : `Покупатели BACI: ${ND}.`}{' '}
          {share
            ? `Крупнейшая группа товарного экспорта - ${share.name}, ${fmtPct(share.pct)}.`
            : `Группы товарного экспорта: ${ND}.`}{' '}
          Курс, резервы и долг, если ряд есть, стоят графиком. Это не прогноз курса. В платный выпуск о торговле эти ряды
          МВФ не входят.
        </p>
        <ObservedLines
          country={country}
          items={OPEN_CHARTS.filter((item) => item.id === 'fxUsd' || item.id === 'wdi:FI.RES.TOTL.CD' || item.id === 'wdi:GC.DOD.TOTL.GD.ZS')}
        />
        <ObservedLines
          country={country}
          items={[
            { id: 'wdi:NE.EXP.GNFS.CD', label: 'Экспорт товаров и услуг', cite: 'Всемирный банк' },
            { id: 'wdi:NE.IMP.GNFS.CD', label: 'Импорт товаров и услуг', cite: 'Всемирный банк' },
          ]}
        />
      </section>

      <section>
        <h2>Что проверить перед решением о проекте</h2>
        {flags.length ? (
          <ul>
            {flags.map((item) => (
              <li key={item}>{hyphenate(item)}</li>
            ))}
          </ul>
        ) : (
          <p>{ND}.</p>
        )}
      </section>

      <section>
        <h2>Кто отвечает за сведения</h2>
        {named.length ? (
          <ul>
            {named.map((maker) => (
              <li key={`${maker.name}-${maker.role}`}>
                {hyphenate(maker.name)}, {hyphenate(maker.role)}
                {maker.asOf ? `, ${hyphenate(maker.asOf)}` : ''}
                {maker.sourceUrl ? (
                  <>
                    {' '}
                    <a href={maker.sourceUrl}>Источник</a>
                  </>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <p>{ND}.</p>
        )}
        {clashes.length ? (
          <p>
            На карточке одна и та же роль записана разными именами. Оба варианта оставлены: {clashes.join('. ')}.
          </p>
        ) : null}
        <p>Телефонов в этой справке нет.</p>
      </section>
    </article>
  )
}

import type { ReactNode } from 'react'
import { TEMPLATE_ISSUE_LABEL } from '../content/templateCountries'
import {
  ND,
  fmtCompactUsd,
  fmtExactUsd,
  fmtPct,
  hyphenate,
  observed,
  topExportShare,
  topPartner,
} from '../lib/templateText'
import type { CountryProfile } from '../types'

function Source({ children }: { children: ReactNode }) {
  return <p className="muted small">Источник: {children}</p>
}

/** Краткая справка по уже записанным рядам. Новых чисел нет. */
export function TemplatePassport({ country }: { country: CountryProfile }) {
  const growth = observed(country, 'wdi:NY.GDP.MKTP.KD.ZG')
  const gdp = observed(country, 'gdpUsd')
  const share = topExportShare(country)
  const buyer = topPartner(country, 'export')
  const electricity = observed(country, 'electricity')
  const milex = observed(country, 'milex')

  return (
    <article className="one-pager__sheet template-sheet">
      <header className="one-pager__header">
        <p className="eyebrow">
          {country.nameRu} · {TEMPLATE_ISSUE_LABEL}
        </p>
        <h1>{country.nameRu} за минуту</h1>
        <p>
          Ниже только то, что уже есть в записи наблюдения или в долях торговли. План бюджета, прогноз и оценка расхода
          подписаны отдельно. Пустая ячейка - {ND}.
        </p>
      </header>

      <section>
        <h2>Шесть показателей для первого решения</h2>
        <table className="dossier__table">
          <thead>
            <tr>
              <th>Показатель</th>
              <th>Значение</th>
              <th>Период и основание</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Реальный рост ВВП</td>
              <td>{growth ? fmtPct(growth.value) : ND}</td>
              <td>
                {growth
                  ? `${growth.year}, национальные счета Всемирного банка. Это итог ряда, не прогноз.`
                  : 'Ряда реального роста в записи наблюдения нет. Из уровня ВВП он здесь не вычисляется.'}
              </td>
            </tr>
            <tr>
              <td>ВВП в текущих долларах</td>
              <td>{gdp ? fmtCompactUsd(gdp.value) : ND}</td>
              <td>
                {gdp
                  ? `${gdp.year}, запись ${fmtExactUsd(gdp.value)}. Ряд уже в долларах, отдельный курс не применялся.`
                  : 'Ряда ВВП в текущих долларах нет.'}
              </td>
            </tr>
            <tr>
              <td>Крупнейшая доля товарного экспорта</td>
              <td>{share ? `${share.name}, ${fmtPct(share.pct)}` : ND}</td>
              <td>
                {share
                  ? `${share.year ?? ND}, UN Comtrade, доля группы товаров. Это не разбивка внутри группы.`
                  : 'Долей топлива, продовольствия и руд в записи нет.'}
              </td>
            </tr>
            <tr>
              <td>Крупнейший покупатель</td>
              <td>{buyer ? `${buyer.name}, ${fmtPct(buyer.pct)}` : ND}</td>
              <td>
                {buyer
                  ? `${buyer.year ?? ND}, BACI, доля суммы партнёров в срезе. Это не доля всех деклараций другого года.`
                  : 'Среза покупателей BACI нет.'}
              </td>
            </tr>
            <tr>
              <td>Доступ к электричеству</td>
              <td>{electricity ? fmtPct(electricity.value) : ND}</td>
              <td>
                {electricity
                  ? `${electricity.year}, доля населения страны. Это не мощность на конкретном адресе.`
                  : 'Ряда доступа к электричеству нет.'}
              </td>
            </tr>
            <tr>
              <td>Военные расходы</td>
              <td>{milex ? fmtCompactUsd(milex.value) : ND}</td>
              <td>
                {milex
                  ? `${milex.year}, оценка SIPRI через ряд Всемирного банка, запись ${fmtExactUsd(milex.value)}. Это не ассигнование закона.`
                  : 'Ряда военных расходов нет. Ассигнование закона тоже не записано.'}
              </td>
            </tr>
          </tbody>
        </table>
        <Source>
          {gdp?.sourceUrl ? <a href={gdp.sourceUrl}>Всемирный банк, ВВП</a> : 'Всемирный банк, ВВП'}
          {', '}
          {growth?.sourceUrl ? <a href={growth.sourceUrl}>реальный рост</a> : 'реальный рост'}
          {', '}
          <a href="https://data.worldbank.org/indicator/EG.ELC.ACCS.ZS">доступ к электричеству</a>
          {', '}
          <a href="https://www.cepii.fr/CEPII/en/bdd_modele/bdd_modele_item.asp?id=37">CEPII, BACI</a>
          {', '}
          <a href="https://comtradeplus.un.org/">UN Comtrade</a>
          {', '}
          <a href="https://www.sipri.org/databases/milex">SIPRI</a>.
        </Source>
      </section>

      <section>
        <h2>Что это означает для бизнеса</h2>
        <p>
          <strong>Валютная выручка.</strong>{' '}
          {buyer && share
            ? `В срезе ${buyer.year ?? ND} крупнейший покупатель - ${buyer.name} (${fmtPct(buyer.pct)}). Крупнейшая товарная группа - ${share.name} (${fmtPct(share.pct)}).`
            : `Среза покупателя или товарной группы нет: ${ND}.`}
        </p>
        <p>
          <strong>Промышленность.</strong>{' '}
          {electricity
            ? `Электричество записано у ${fmtPct(electricity.value)} населения в ${electricity.year} году. Доступная мощность по адресу в этом ряде ${ND}.`
            : `Доступ к электричеству: ${ND}.`}
        </p>
        <p>
          <strong>Государственный заказ.</strong>{' '}
          {milex
            ? `Оценка расходов ${milex.year} года - ${fmtCompactUsd(milex.value)}. Строка закона и касса за тот же год - ${ND}. Перед отгрузкой нужна отдельная проверка оплаты.`
            : `Оценка военных расходов и строка закона - ${ND}.`}
        </p>
      </section>

      <section>
        <h2>Бюджет, оборона и военно-техническое сотрудничество</h2>
        <p>
          {milex
            ? `Оценка SIPRI за ${milex.year} год - ${fmtCompactUsd(milex.value)}. Ассигнование закона на оборону в материалах страны не записано: ${ND}. Денежный объём военно-технического сотрудничества одной суммой не установлен.`
            : `Оценка SIPRI, ассигнование закона и сумма военно-технического сотрудничества - ${ND}.`}
        </p>
        <p>
          {country.suppliers.length
            ? `На карточке названы поставщики: ${country.suppliers.map((item) => hyphenate(item.country)).join(', ')}. Это перечень записей, не подтверждённый контрактный итог.`
            : `Поставщики вооружения на карточке не названы: ${ND}.`}
        </p>
      </section>

      <section>
        <h2>Ограничение</h2>
        <p>
          Телефоны и персональные номера не копировались. Курс для пересчёта здесь не нужен: долларовые ряды уже опубликованы в долларах. Где ряда нет, стоит {ND}, а не оценка.
        </p>
      </section>
    </article>
  )
}

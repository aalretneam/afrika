import { useLocale } from '../i18n/LocaleContext'
import { TEMPLATE_ISSUE_LABEL } from '../content/templateCountries'
import { ND, fmtCompactUsd, fmtPct, hyphenate, observed, topPartner } from '../lib/templateText'
import type { CountryProfile } from '../types'
import { PartnerBars } from './TemplateCharts'

/** Отдельный выпуск о ввозе. Это не платный PDF о торговле. */
export function TemplateMarketEntry({
  country,
  preview = false,
  onClosePreview,
  onPrint,
}: {
  country: CountryProfile
  preview?: boolean
  onClosePreview?: () => void
  onPrint?: () => void
}) {
  const { t } = useLocale()
  const seller = topPartner(country, 'import')
  const milex = observed(country, 'milex')
  const channels = country.marketChannels ?? []
  const needs = country.marketNeeds ?? []
  const flags = country.redFlags ?? []

  return (
    <div className={`dossier dossier--market${preview ? ' dossier--preview' : ''}`} data-print-root>
      {preview ? (
        <div className="one-pager__toolbar no-print">
          <p className="muted small">Ввоз товаров в {country.nameRu}</p>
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

      <article className="dossier__sheet template-sheet">
        <header className="dossier__section">
          <p className="eyebrow">
            {country.nameRu} · {TEMPLATE_ISSUE_LABEL}
          </p>
          <h1>Ввоз товаров в {country.nameRu}</h1>
          <p>
            {seller
              ? `Крупнейший поставщик импорта в срезе BACI ${seller.year ?? ND} - ${seller.name}, ${fmtPct(seller.pct)}.`
              : `Срез поставщиков импорта: ${ND}.`}{' '}
            Пошлина, стандарт и сбор за оформление в этой сборке не записаны: {ND}. Телефоны не приводятся.
          </p>
        </header>

        <section className="dossier__section">
          <h2>Что уже видно по деньгам</h2>
          <table className="dossier__table">
            <thead>
              <tr>
                <th>Контур</th>
                <th>Цифра</th>
                <th>Статус</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Военные расходы</td>
                <td>{milex ? fmtCompactUsd(milex.value) : ND}</td>
                <td>
                  {milex
                    ? `Оценка SIPRI за ${milex.year} год. Ряд уже в долларах, курс пересчёта не применялся. Не закон и не касса.`
                    : ND}
                </td>
              </tr>
              <tr>
                <td>Ассигнование закона</td>
                <td>{ND}</td>
                <td>Закон о бюджете в эту сборку не внесён.</td>
              </tr>
              <tr>
                <td>Касса</td>
                <td>{ND}</td>
                <td>Исполнение оплаты не записано.</td>
              </tr>
            </tbody>
          </table>
          <PartnerBars country={country} direction="import" title="Поставщики импорта" />
        </section>

        <section className="dossier__section">
          <h2>Что на карточке сказано о спросе</h2>
          {country.products.length ? (
            <p>Номенклатура: {country.products.map(hyphenate).join('; ')}.</p>
          ) : (
            <p>Номенклатура: {ND}.</p>
          )}
          {needs.length ? (
            <ol>
              {needs.map((item) => (
                <li key={item.rank}>
                  {hyphenate(item.need)}. {hyphenate(item.why)}
                  {item.basis ? ` Основание записи: ${hyphenate(item.basis)}.` : ''}
                </li>
              ))}
            </ol>
          ) : (
            <p>Отдельный список потребностей: {ND}.</p>
          )}
          {channels.length ? (
            <ul>
              {channels.map((item) => (
                <li key={item.channel}>
                  {hyphenate(item.channel)}, {hyphenate(item.when)}
                  {item.note ? `. ${hyphenate(item.note)}` : ''}
                </li>
              ))}
            </ul>
          ) : (
            <p>Канал входа отдельной записью: {ND}.</p>
          )}
          {flags.length ? (
            <ul>
              {flags.map((item) => (
                <li key={item}>{hyphenate(item)}</li>
              ))}
            </ul>
          ) : null}
        </section>

        <section className="dossier__section">
          <h2>Куда обратиться до первого заказа</h2>
          {country.decisionMakers.some((item) => item.name?.trim()) ? (
            <ul>
              {country.decisionMakers
                .filter((item) => item.name?.trim())
                .map((item) => (
                  <li key={`${item.name}-${item.role}`}>
                    {hyphenate(item.name)}, {hyphenate(item.role)}
                  </li>
                ))}
            </ul>
          ) : (
            <p>{ND}.</p>
          )}
          <p>Номера телефонов в материалы страны не вносились.</p>
        </section>
      </article>
    </div>
  )
}

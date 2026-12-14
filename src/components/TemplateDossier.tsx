import { useLocale } from '../i18n/LocaleContext'
import { TEMPLATE_ISSUE_LABEL } from '../content/templateCountries'
import { ND, fmtCompactUsd, fmtPct, observed, topExportShare, topPartner } from '../lib/templateText'
import type { CountryProfile } from '../types'
import { CommodityBars, ObservedLines, PartnerBars } from './TemplateCharts'

const ACCOUNTS = [
  { id: 'gdpUsd', label: 'ВВП, текущие доллары', cite: 'Всемирный банк' },
  { id: 'wdi:NY.GDP.MKTP.KD.ZG', label: 'Реальный рост ВВП', cite: 'Всемирный банк' },
  { id: 'wdi:NE.EXP.GNFS.CD', label: 'Экспорт товаров и услуг', cite: 'Всемирный банк' },
  { id: 'wdi:NE.IMP.GNFS.CD', label: 'Импорт товаров и услуг', cite: 'Всемирный банк' },
] as const

/** Платный выпуск: только ряды, которые реестр пускает в PDF. */
export function TemplateDossier({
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
  const gdp = observed(country, 'gdpUsd')
  const growth = observed(country, 'wdi:NY.GDP.MKTP.KD.ZG')
  const share = topExportShare(country)
  const buyer = topPartner(country, 'export')
  const seller = topPartner(country, 'import')

  return (
    <div className={`dossier${preview ? ' dossier--preview' : ''}`} data-print-root>
      {preview ? (
        <div className="one-pager__toolbar no-print">
          <p className="muted small">
            {country.nameRu}: внешняя торговля и национальные счета.
          </p>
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
          <h1>
            {country.nameRu}: внешняя торговля и национальные счета
          </h1>
          <p>
            {share
              ? `Крупнейшая группа товарного экспорта - ${share.name}, ${fmtPct(share.pct)}${share.year ? `, ${share.year}` : ''}.`
              : `Группы товарного экспорта: ${ND}.`}{' '}
            {buyer
              ? `Крупнейший покупатель в срезе BACI - ${buyer.name}, ${fmtPct(buyer.pct)}.`
              : `Покупатели: ${ND}.`}{' '}
            {gdp
              ? `ВВП ${gdp.year} года - ${fmtCompactUsd(gdp.value)}. Ряд уже в долларах.`
              : `ВВП: ${ND}.`}
          </p>
          <p>
            {growth
              ? `Реальный рост ${growth.year} года - ${fmtPct(growth.value)}. Это итог национальных счетов, не прогноз.`
              : `Реальный рост: ${ND}. Ряд в записи наблюдения отсутствует, и из номинального ВВП он здесь не считается.`}
          </p>
          <p>
            В этот выпуск не входят курс, резервы и инфляция МВФ, военные расходы, население ООН, безработица МОТ,
            товарный итог ВТО, закон о бюджете и касса. Реестр прав не пускает их в платный PDF. На открытой карточке и в
            подробном выпуске они остаются, если ряд записан.
          </p>
        </header>

        <section className="dossier__section">
          <h2>Национальные счета</h2>
          <p>Точки ряда на графике. Списком под графиком они не повторяются.</p>
          <ObservedLines country={country} items={ACCOUNTS} />
        </section>

        <section className="dossier__section">
          <h2>Состав экспорта и партнёры</h2>
          <CommodityBars country={country} />
          <PartnerBars country={country} direction="export" title="Покупатели" />
          <p>
            {seller
              ? `Крупнейший поставщик импорта в том же типе среза - ${seller.name}, ${fmtPct(seller.pct)}.`
              : `Поставщики импорта: ${ND}.`}
          </p>
          <PartnerBars country={country} direction="import" title="Поставщики импорта" />
          <p className="muted small">
            Источники:{' '}
            <a href="https://data.worldbank.org/indicator/NY.GDP.MKTP.CD">Всемирный банк, национальные счета</a>,{' '}
            <a href="https://www.cepii.fr/CEPII/en/bdd_modele/bdd_modele_item.asp?id=37">CEPII, BACI</a>,{' '}
            <a href="https://comtradeplus.un.org/">UN Comtrade</a>.
          </p>
        </section>
      </article>
    </div>
  )
}

import type { ReactNode } from 'react'
import { useLocale } from '../i18n/LocaleContext'
import { ZMB_ISSUE_ISO } from '../content/zmbIssue'

const ISSUE_DATE = ZMB_ISSUE_ISO

const RU_MONTHS = [
  'января',
  'февраля',
  'марта',
  'апреля',
  'мая',
  'июня',
  'июля',
  'августа',
  'сентября',
  'октября',
  'ноября',
  'декабря',
]

function ruLongDate(iso: string) {
  const [year, month, day] = iso.split('-').map(Number)
  const name = RU_MONTHS[month - 1]
  if (!year || !name || !day) return iso
  return `${day} ${name} ${year}`
}

function Source({ children }: { children: ReactNode }) {
  return <p className="muted small">Источник: {children}</p>
}

const LEAD = [
  'Краткая справка о населении, языках, религии и нормах общения. Рассчитана на туристов и деловых партнёров. Цифры - из переписи ZamStats 2022 и открытых рядов; деловой этикет - из Country Commercial Guide США (обновление 23 марта 2026).',
  'Факты и практические рекомендации разделены. Пробелы в данных не заполняются оценками.',
]

export function ZmbPeopleCustoms({
  iso3,
  preview = false,
  onClosePreview,
  onPrint,
}: {
  iso3: string
  preview?: boolean
  onClosePreview?: () => void
  onPrint?: () => void
}) {
  const { t } = useLocale()
  if (iso3 !== 'ZMB') return null

  return (
    <div className={`dossier dossier--market${preview ? ' dossier--preview' : ''}`} data-print-root>
      {preview ? (
        <div className="one-pager__toolbar no-print">
          <p className="muted small">Народ и обычаи Замбии</p>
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

      <article className="dossier__sheet">
        <header className="dossier__section">
          <p className="eyebrow">Замбия · {ruLongDate(ISSUE_DATE)}</p>
          <h1>Народ и обычаи</h1>
          {LEAD.map((paragraph) => (
            <p key={paragraph.slice(0, 48)}>{paragraph}</p>
          ))}
        </header>

        <section className="dossier__section">
          <h2>Население и состав</h2>
          <p>
            По переписи населения и жилья 2022 года ZamStats страна многоэтнична: более 70 этнических групп и
            сопоставимое число языков и диалектов. Крупнейшая названная этническая группа - бемба (25,4% населения),
            вторая - тонга (14,9%). Остальные группы в ключевом резюме главы переписи сведены отдельно; в таблице
            и на рисунке отчёта дополнительно выделены чева, лози, тумбука, нсенга, нгони, каонде и другие.
          </p>
          <p>
            Население по ряду Всемирного банка (WDI) за 2024 год - 21,31 млн. Городское население в том же ряду -
            45,5%. Это другой источник и другой год, чем перепись 2022: цифры рядом не склеивать без оговорки.
          </p>
          <Source>
            ZamStats, 2022 Census of Population and Housing: National Analytical Report, глава 10 (Language and
            Ethnicity), ключевые выводы и рис. 10.4 ·{' '}
            <a
              href="https://www.zamstats.gov.zm/wp-content/uploads/2025/08/2022-Census-National-Analytical-Report.pdf"
              target="_blank"
              rel="noreferrer"
            >
              PDF отчёта
            </a>
            . Население и урбанизация: World Bank WDI SP.POP.TOTL / SP.URB.TOTL.IN.ZS (в карточке страны).
          </Source>
        </section>

        <section className="dossier__section">
          <h2>Языки</h2>
          <p>
            Официальный язык государства, образования и коммерции - английский. Семь региональных языков официально
            признаны для местного общения и образования: бемба, каонде, лози, лунда, лувале, ньянджа и тонга.
          </p>
          <p>
            Язык общения дома (language of communication) в переписи 2022: бемба - 34,0%, тонга - 12,8%, ньянджа -
            11,4%. Английский как основной домашний язык - только 1,9% по стране (в городах 4,1%, в сельской
            местности 0,1%). В городах доля бембы выше (46,7%), в сельской местности - 23,8%.
          </p>
          <p>
            По укрупнённым языковым группам за 2022 год: бемба - 40,1%, ньянджа - 21,9%, тонга - 15,8%. Это другая
            агрегация, чем отдельные языки общения дома: сравнивать только внутри одного ряда.
          </p>
          <table className="dossier__table">
            <thead>
              <tr>
                <th>Показатель (перепись 2022)</th>
                <th>Доля</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Бемба - язык общения дома</td>
                <td>34,0%</td>
              </tr>
              <tr>
                <td>Тонга - язык общения дома</td>
                <td>12,8%</td>
              </tr>
              <tr>
                <td>Ньянджа - язык общения дома</td>
                <td>11,4%</td>
              </tr>
              <tr>
                <td>Английский - язык общения дома</td>
                <td>1,9%</td>
              </tr>
              <tr>
                <td>Этническая группа бемба</td>
                <td>25,4%</td>
              </tr>
              <tr>
                <td>Этническая группа тонга</td>
                <td>14,9%</td>
              </tr>
            </tbody>
          </table>
          <Source>
            ZamStats, National Analytical Report 2022, глава 10, ключевые выводы; рис. 10.1 и 10.3 ·{' '}
            <a
              href="https://www.zamstats.gov.zm/wp-content/uploads/2025/08/2022-Census-National-Analytical-Report.pdf"
              target="_blank"
              rel="noreferrer"
            >
              PDF отчёта
            </a>
            . Country Commercial Guide США также называет английский официальным и перечисляет те же семь
            доминирующих местных языков ·{' '}
            <a
              href="https://www.trade.gov/country-commercial-guides/zambia-business-travel"
              target="_blank"
              rel="noreferrer"
            >
              trade.gov
            </a>
            .
          </Source>
        </section>

        <section className="dossier__section">
          <h2>Религия</h2>
          <p>
            По переписи 2022: христиане - 98,0% населения, ислам - 0,5%, без религиозной принадлежности - 1,3%.
            Африканские традиционные религии и прочие группы занимают доли меньше процента в ключевой сводке.
            Христианство преобладает и в городах, и в сельской местности.
          </p>
          <Source>
            ZamStats, National Analytical Report 2022, раздел 3.4 Religion (рис. 3.13) ·{' '}
            <a
              href="https://www.zamstats.gov.zm/wp-content/uploads/2025/08/2022-Census-National-Analytical-Report.pdf"
              target="_blank"
              rel="noreferrer"
            >
              PDF отчёта
            </a>
            .
          </Source>
        </section>

        <section className="dossier__section">
          <h2>Деловой этикет - факты из открытого гида</h2>
          <p>
            Ниже - формулировки Country Commercial Guide Министерства торговли США по Замбии (Business Travel,
            последняя публикация 23 марта 2026). Это описание обычной деловой практики, а не прогноз поведения
            конкретного контрагента.
          </p>
          <ul>
            <li>
              Деловое право опирается в основном на британскую традицию; деловые обычаи близки к практике США и
              Европы.
            </li>
            <li>
              Прямой и конфликтный стиль общения обычно плохо принимается. Ожидаются вежливость и сдержанность.
            </li>
            <li>Деловой дресс-код в целом формальный и консервативный для мужчин и женщин.</li>
            <li>Рекомендуется иметь достаточный запас визитных карточек.</li>
            <li>
              При знакомстве часто используют формальные обращения: Mr., Ms., Dr., Eng., Prof. и фамилию.
            </li>
            <li>
              Государственные учреждения: обычно 8:00-17:00 с перерывом 13:00-14:00, пн-пт. Банки чаще
              8:00-15:30 в будни; суббота у части банков - ограниченный график.
            </li>
            <li>
              Часовой пояс - CAT (UTC+2), перехода на летнее время нет. Платежи внутри страны по закону - в квачах,
              даже если цена названа в долларах.
            </li>
          </ul>
          <Source>
            U.S. International Trade Administration, Zambia - Business Travel ·{' '}
            <a
              href="https://www.trade.gov/country-commercial-guides/zambia-business-travel"
              target="_blank"
              rel="noreferrer"
            >
              trade.gov/country-commercial-guides/zambia-business-travel
            </a>
            .
          </Source>
        </section>

        <section className="dossier__section">
          <h2>Практика для туриста и визита</h2>
          <p>
            Практические пункты ниже опираются на тот же гид trade.gov и на уже принятые в проекте оговорки по
            источникам. Где жёсткой цифры или нормы в открытом гиде нет - пробел не заполняется.
          </p>
          <ul>
            <li>
              Английский - рабочий язык госучреждений и коммерции; в сельской местности и на рудниках полезны
              приветствия на местном языке региона (бемба, ньянджа, тонга и др.), но доля английского как
              домашнего языка мала (см. таблицу выше).
            </li>
            <li>
              Консервативная одежда уместна в городах и особенно при визитах в госучреждения. Детальных
              количественных правил дресс-кода для туристов в гиде trade.gov нет - только общая формула
              «formal and conservative» для деловых поездок.
            </li>
            <li>
              Малярия эндемична; гид рекомендует профилактику. Базовая медицина вне крупных городов ограничена;
              для тяжёлых случаев часто нужна эвакуация.
            </li>
            <li>
              По состоянию на дату гида Zambia обычно в advisory Level 1 (обычные меры предосторожности); актуальный
              статус проверяют по travel.state.gov. На Copperbelt у границы с ДР Конго отмечались всплески
              преступности из-за нестабильности по ту сторону границы.
            </li>
            <li>
              Лекарства: в прошлом DEC задерживала путешественников за OTC-препараты с дифенгидрамином
              (например Benadryl) - вещество в списке контролируемых. Рецептурные препараты - в оригинальной
              упаковке и с рецептом врача.
            </li>
          </ul>
          <Source>
            U.S. International Trade Administration, Zambia - Business Travel (разделы Travel Advisory, Health,
            Language, Business Customs) ·{' '}
            <a
              href="https://www.trade.gov/country-commercial-guides/zambia-business-travel"
              target="_blank"
              rel="noreferrer"
            >
              trade.gov
            </a>
            . Актуальные travel advisory: U.S. Department of State.
          </Source>
        </section>

        <section className="dossier__section">
          <h2>Границы этой справки</h2>
          <ul>
            <li>Не включает прогнозы демографии, миграции или «ожидаемого» поведения контрагентов.</li>
            <li>
              Не подменяет социоэкономическую карточку (ВВП, бедность, безработица) и не дублирует справку по ввозу
              товаров.
            </li>
            <li>
              Точные доли всех этнических групп кроме бембы и тонги в ключевом резюме главы 10 не перечислены
              поимённо с процентами; полный ряд - в таблицах и рисунках PDF переписи.
            </li>
            <li>Дата среза подготовленных справок Замбии: {ruLongDate(ISSUE_DATE)}.</li>
          </ul>
        </section>
      </article>
    </div>
  )
}

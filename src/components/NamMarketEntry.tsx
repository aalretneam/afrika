import type { ReactNode } from 'react'
import { useLocale } from '../i18n/LocaleContext'
import { NAM_ISSUE_ISO } from '../content/namIssue'
import { namCorridors, namEntryLead, namEntrySources, namEntrySteps } from '../content/namEntry'

const ISSUE_DATE = NAM_ISSUE_ISO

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
  'Легальный покупатель военной продукции - государство. Намибия не находится под режимом санкций Совета Безопасности, аналогичным режиму 1533 для ДР Конго. Это не отменяет экспортный контроль страны-поставщика.',
  'Денежный объём военно-технического сотрудничества одной суммой не установлен. Реалистичный вход для новой платформы в открытых источниках не описан: нет выгрузки передач и нет подтверждённых контрактов 2025-2026 годов.',
  'Суммы ниже разделены на оценку SIPRI и ассигнование закона. Касса исполнения на дату среза не найдена.',
]

export function NamMarketEntry({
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
  if (iso3 !== 'NAM') return null

  return (
    <div className={`dossier dossier--market${preview ? ' dossier--preview' : ''}`} data-print-root>
      {preview ? (
        <div className="one-pager__toolbar no-print">
          <p className="muted small">Ввоз товаров в Намибию</p>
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

      <article className="dossier__sheet nam-sheet">
        <header className="dossier__section">
          <p className="eyebrow">Намибия · {ruLongDate(ISSUE_DATE)}</p>
          <h1>Ввоз товаров в Намибию</h1>
          {LEAD.map((paragraph) => (
            <p key={paragraph.slice(0, 48)}>{paragraph}</p>
          ))}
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
                <td>368 млн долларов в 2024 году, 411 млн в 2025-м</td>
                <td>Оценка SIPRI, округление карточки. Не закон и не касса.</td>
              </tr>
              <tr>
                <td>Vote 08 Defence, закон 2026</td>
                <td>7 535 500 тыс. намибийских долларов</td>
                <td>Ассигнование Act 1 of 2026 на год до 31.03.2027.</td>
              </tr>
              <tr>
                <td>Та же строка после поправки</td>
                <td>7 719 484 тыс. намибийских долларов</td>
                <td>Act 3 of 2026, Gazette 9089, 09.12.2026.</td>
              </tr>
              <tr>
                <td>Поправка в долларах</td>
                <td>около 431,5 млн долларов</td>
                <td>Деление 7 719 484 000 на курс Всемирного банка 2025 года 17,8887. Не SIPRI.</td>
              </tr>
              <tr>
                <td>Касса</td>
                <td>нет данных</td>
                <td>Исполнение Vote 08 на дату среза в открытых источниках не выгружено.</td>
              </tr>
            </tbody>
          </table>
          <Source>
            <a href="https://www.sipri.org/databases/milex">SIPRI</a>. Appropriation Act 1 of 2026. Appropriation
            Amendment Act 3 of 2026. Всемирный банк, PA.NUS.FCRF, 2025.
          </Source>
        </section>

        <section className="dossier__section">
          <h2>Пять шагов до отгрузки военной продукции</h2>
          <table className="dossier__table">
            <thead>
              <tr>
                <th>Шаг</th>
                <th>Что сделать</th>
                <th>Чего не хватает для перехода</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>1. Покупатель</td>
                <td>Только государство: Министерство обороны и сил обороны, сертификат конечного пользователя.</td>
                <td>Кто подписывает сертификат Намибии - нет данных.</td>
              </tr>
              <tr>
                <td>2. Канал</td>
                <td>Межправительственное соглашение или прямой контракт с министерством.</td>
                <td>Текст действующего военного соглашения с Россией на дату среза не найден.</td>
              </tr>
              <tr>
                <td>3. Оплата</td>
                <td>Письменное подтверждение строки бюджета и порядок платежа до отгрузки.</td>
                <td>Касса конкретной будущей поставки - нет данных, пока нет договора.</td>
              </tr>
              <tr>
                <td>4. Пакет</td>
                <td>Изделие, запасные части, обучение и обслуживание.</td>
                <td>Состав уже стоящей на вооружении техники в открытой выгрузке SIPRI на дату среза не снят.</td>
              </tr>
              <tr>
                <td>5. Комплаенс</td>
                <td>Списки экспортного контроля страны поставщика и санкционные списки.</td>
                <td>Отдельного режима ООН по Намибии, как 1533 для ДРК, нет. Это не замена проверке контрагента.</td>
              </tr>
            </tbody>
          </table>
        </section>

        <section className="dossier__section">
          <h2>Куда смотреть по типу изделия</h2>
          <p>
            Открытая карточка называет профиль качественно: патруль и лёгкая броня. Подтверждённых закупок ударных БПЛА,
            ПВО средней дальности или новых бронемашин в 2025-2026 годах в этой справке нет. Пока нет выгрузки SIPRI Arms
            Transfers, вход по типу изделия - нет данных, а не низкий или высокий.
          </p>
        </section>

        <section className="dossier__section">
          <h2>Гражданский ввоз товаров</h2>
          <p>{namEntryLead}</p>
          {namEntrySteps.map((step) => (
            <p key={step.title}>
              <strong>{step.title}.</strong> {step.detail}
            </p>
          ))}
          <table className="dossier__table">
            <thead>
              <tr>
                <th>Коридор</th>
                <th>Порт</th>
                <th>Погранпереход</th>
                <th>Комментарий</th>
              </tr>
            </thead>
            <tbody>
              {namCorridors.map((row) => (
                <tr key={row.corridor}>
                  <td>{row.corridor}</td>
                  <td>{row.port}</td>
                  <td>{row.border}</td>
                  <td>{row.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <Source>
            {namEntrySources.map((item, index) => (
              <span key={item.url}>
                {index ? ' · ' : ''}
                <a href={item.url}>{item.label}</a>
              </span>
            ))}
          </Source>
        </section>
      </article>
    </div>
  )
}

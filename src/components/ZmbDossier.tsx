import { useLocale } from '../i18n/LocaleContext'
import { fmtExact, fmtNum } from '../lib/drcDossier.mjs'
import { fmtShare } from '../lib/zmbDossier.mjs'
import { zambiaDossierFor, type ZambiaDossier } from '../lib/zmbDossier.ts'

interface PreviewProps {
  iso3: string
  preview?: boolean
  onClosePreview?: () => void
  onPrint?: () => void
}

function Bars({ rows }: { rows: { name: string; value: number; hint?: string }[] }) {
  const width = 640
  const labelW = 168
  const rowH = 32
  const height = rows.length * rowH + 4
  const max = Math.max(...rows.map((row) => row.value), 1)
  const barW = width - labelW - 92
  return (
    <svg className="dossier__chart" viewBox={`0 0 ${width} ${height}`} role="img">
      {rows.map((row, index) => {
        const y = index * rowH
        const w = (row.value / max) * barW
        return (
          <g key={row.name}>
            <text x={0} y={y + 20} className="dossier__chart-label">
              {row.name}
            </text>
            <rect x={labelW} y={y + 6} width={Math.max(w, 1)} height={16} />
            <text x={labelW + w + 8} y={y + 20} className="dossier__chart-value">
              {row.hint ?? fmtNum(row.value, 1)}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

function GrowthLine({ points }: { points: { year: number; value: number }[] }) {
  const width = 640
  const height = 220
  const padL = 36
  const padR = 12
  const padT = 16
  const padB = 28
  const min = Math.min(...points.map((point) => point.value), 0)
  const max = Math.max(...points.map((point) => point.value))
  const span = max - min || 1
  const innerW = width - padL - padR
  const innerH = height - padT - padB
  const coords = points.map((point, index) => {
    const x = padL + (points.length === 1 ? innerW / 2 : (index / (points.length - 1)) * innerW)
    const y = padT + ((max - point.value) / span) * innerH
    return { ...point, x, y }
  })
  const d = coords.map((point, index) => `${index === 0 ? 'M' : 'L'}${point.x},${point.y}`).join(' ')
  return (
    <svg className="dossier__chart" viewBox={`0 0 ${width} ${height}`} role="img">
      <text x={4} y={padT + 10} className="dossier__chart-label">
        {fmtNum(max, 1)}
      </text>
      <text x={4} y={padT + innerH} className="dossier__chart-label">
        {fmtNum(min, 1)}
      </text>
      <path d={d} fill="none" stroke="currentColor" strokeWidth="2" />
      {coords.map((point) => (
        <g key={point.year}>
          <circle cx={point.x} cy={point.y} r="3" />
          <text x={point.x} y={height - 8} textAnchor="middle" className="dossier__chart-label">
            {String(point.year).slice(2)}
          </text>
        </g>
      ))}
    </svg>
  )
}

function SamplePages({ model }: { model: ZambiaDossier }) {
  if (!model.sample) return null
  return (
    <>
      {model.sample.pages.map((page) => (
        <section
          key={page.id}
          className={`dossier__section${page.id === 'sample-2' ? ' dossier__break' : ''}`}
          id={page.id}
        >
          <p className="eyebrow">{page.kicker}</p>
          <h2>{page.heading}</h2>
          {page.paragraphs.map((paragraph) => (
            <p key={paragraph.slice(0, 48)}>{paragraph}</p>
          ))}
        </section>
      ))}
    </>
  )
}

export function ZambiaDossierSample({ iso3 }: { iso3: string }) {
  const { locale, t } = useLocale()
  const model = zambiaDossierFor(iso3)
  if (!model?.sample) return null
  return (
    <section className="dossier-card">
      <h3>{model.title}</h3>
      {locale === 'en' ? <p className="muted small">{t('dataRuNote')}</p> : null}
      <p className="muted small">
        Версия {model.version}, {model.date}. Две страницы образца: о чём справка и что есть в полном тексте.
      </p>
      <SamplePages model={model} />
    </section>
  )
}

function billions(value: number) {
  return value / 1_000_000_000
}

export function ZmbDossier({
  iso3,
  preview = false,
  onClosePreview,
  onPrint,
}: PreviewProps) {
  const { locale, t } = useLocale()
  const model = zambiaDossierFor(iso3)
  if (!model) return null
  const concentration = model.concentration
  const tradeRows = (model.accounts?.rows ?? []).filter((row) => row.exp != null && row.imp != null)
  const gdpRows = (model.accounts?.rows ?? []).filter((row) => row.gdp != null)

  return (
    <div className={`dossier${preview ? ' dossier--preview' : ''}`} data-print-root>
      {preview ? (
        <div className="one-pager__toolbar no-print">
          <p className="muted small">
            {model.title}. Версия {model.version}.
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

      <article className="dossier__sheet">
        <header className="dossier__section">
          <p className="eyebrow">
            Платный выпуск · версия {model.version} · {model.date}
          </p>
          <h1>{model.title}</h1>
          {locale === 'en' ? <p className="muted small">{t('dataRuNote')}</p> : null}
          <p>
            Одна справка по Замбии. Текст на русском. Английский перевод карточки и этого досье не делался.
            {model.forSale
              ? ' Выпуск можно предлагать: каждый ряд внутри него классифицирован и допущен реестром в PDF.'
              : ' Выпуск на продажу не выставляется: внутри есть ряд без классификации или без допуска в PDF.'}
          </p>
          <p className="muted small">
            Ряды выпуска: {model.usedSeries.join(', ')}. Курс, кассовое исполнение, резервы в месяцах импорта,
            военные расходы и долларовый итог товарного экспорта не посчитаны: допущенного ряда для них нет.
          </p>
        </header>

        <SamplePages model={model} />

        {concentration ? (
          <section className="dossier__section dossier__break">
            <h2>Состав товарного экспорта</h2>
            <p>
              Три доли — запись наблюдения, направление экспорт, выпуск «{concentration.release}». Это выдержка, не
              переиздание базы. Ссылка показателя: {concentration.sourceUrl}.
            </p>
            <table className="dossier__table">
              <caption>Доли трёх групп и интервал индекса. Индекс — сумма квадратов долей.</caption>
              <thead>
                <tr>
                  <th>Год</th>
                  <th>Топливо</th>
                  <th>Продовольствие</th>
                  <th>Руды и металлы</th>
                  <th>Сумма</th>
                  <th>Остаток</th>
                  <th>Нижняя</th>
                  <th>Верхняя</th>
                </tr>
              </thead>
              <tbody>
                {model.concentrationYears.map((year) => (
                  <tr key={year.year}>
                    <td>{year.year}</td>
                    <td>{fmtShare(year.parts[0].pct)}%</td>
                    <td>{fmtShare(year.parts[1].pct)}%</td>
                    <td>{fmtShare(year.parts[2].pct)}%</td>
                    <td>{fmtShare(year.sum)}%</td>
                    <td>{fmtShare(year.residual)}%</td>
                    <td>{fmtNum(year.lower, 3)}</td>
                    <td>{fmtNum(year.upper, 3)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Bars
              rows={concentration.parts.map((part) => ({
                name: part.name,
                value: part.pct,
                hint: `${fmtShare(part.pct)}%`,
              }))}
            />
            <p>
              Нижняя граница {fmtNum(concentration.lower, 3)} — квадраты только трёх известных долей за {concentration.year}{' '}
              год, остаток как будто распылён до нуля. Верхняя {fmtNum(concentration.upper, 3)} — тот же остаток как одна
              корзина. Настоящий индекс по отдельным товарам между этими границами не лежит обязательно. Медь и кобальт
              этим рядом не разделяются. Долларовый итог товарного экспорта в таблицу не подставлен: ряд ВТО в PDF не
              допущен.
            </p>
          </section>
        ) : null}

        {model.exportPartners ? (
          <section className="dossier__section dossier__break">
            <h2>Покупатели, {model.exportPartners.year}</h2>
            <p>
              Доли — запись наблюдения {model.exportPartners.release}. В файле пять мест, не весь список стран. Сумма
              пяти мест {fmtShare(model.exportPartners.topSum)}%, на остальные страны остаётся{' '}
              {fmtShare(model.exportPartners.tail)}%. Индекс по всем покупателям из этих пяти чисел не строится.
            </p>
            <Bars
              rows={model.exportPartners.rows.map((row) => ({
                name: row.name,
                value: row.pct,
                hint: `${fmtShare(row.pct)}%`,
              }))}
            />
            <p className="muted small">
              Атрибуция: CEPII, BACI V202601, Etalab Open Licence 2.0. {model.exportPartners.sourceUrl}
            </p>
          </section>
        ) : null}

        {model.importPartners ? (
          <section className="dossier__section dossier__break">
            <h2>Поставщики и состав импорта</h2>
            <p>
              Пять мест импорта, та же запись {model.importPartners.release}. Сумма {fmtShare(model.importPartners.topSum)}
              %, хвост {fmtShare(model.importPartners.tail)}%. Индекс по всем поставщикам не строится.
            </p>
            <Bars
              rows={model.importPartners.rows.map((row) => ({
                name: row.name,
                value: row.pct,
                hint: `${fmtShare(row.pct)}%`,
              }))}
            />
            <table className="dossier__table">
              <caption>Топливо и продовольствие в товарном импорте. Доля руд и металлов в этой записи не лежит.</caption>
              <thead>
                <tr>
                  <th>Год</th>
                  <th>Топливо</th>
                  <th>Продовольствие</th>
                  <th>Руды и металлы</th>
                </tr>
              </thead>
              <tbody>
                {model.importShares.map((year) => (
                  <tr key={year.year}>
                    <td>{year.year}</td>
                    {year.cells.map((cell) => (
                      <td key={cell.indicator}>{cell.pct == null ? 'нет в записи' : `${fmtShare(cell.pct)}%`}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            {model.metalsImportMissing ? (
              <p>
                Доля руд и металлов в товарном импорте за эти годы в файле наблюдений отсутствует, поэтому число не
                печатается. Пустую клетку нельзя заполнить долей экспорта: это другой поток.
              </p>
            ) : null}
          </section>
        ) : null}

        {tradeRows.length ? (
          <section className="dossier__section dossier__break">
            <h2>Товары и услуги рядом с ВВП</h2>
            <p>
              Экспорт и импорт товаров и услуг — национальные счета, не долларовый итог только товаров. В записи они есть
              за {tradeRows[0].year}–{tradeRows[tradeRows.length - 1].year}. Суммы ниже — точные значения наблюдения.
              Сальдо — экспорт минус импорт. Доля в ВВП — сумма экспорта и импорта, делённая на ВВП того же года.
            </p>
            <table className="dossier__table">
              <caption>Текущие доллары. Сальдо и доля в ВВП посчитаны из этих столбцов.</caption>
              <thead>
                <tr>
                  <th>Год</th>
                  <th>Экспорт</th>
                  <th>Импорт</th>
                  <th>Сальдо</th>
                  <th>ВВП</th>
                  <th>Э+И к ВВП</th>
                </tr>
              </thead>
              <tbody>
                {tradeRows.map((row) => (
                  <tr key={row.year}>
                    <td>{row.year}</td>
                    <td>{fmtExact(row.exp ?? 0)}</td>
                    <td>{fmtExact(row.imp ?? 0)}</td>
                    <td>{fmtExact(row.balance ?? 0)}</td>
                    <td>{row.gdp == null ? 'нет в записи' : fmtExact(row.gdp)}</td>
                    <td>{row.openness == null ? '—' : `${fmtNum(row.openness, 1)}%`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="dossier__charts">
              <figure>
                <figcaption>Экспорт товаров и услуг, млрд долларов. Три знака: наблюдение, делённое на 1 000 000 000.</figcaption>
                <Bars
                  rows={tradeRows.map((row) => ({
                    name: String(row.year),
                    value: billions(row.exp ?? 0),
                    hint: fmtNum(billions(row.exp ?? 0), 2),
                  }))}
                />
              </figure>
              <figure>
                <figcaption>Импорт товаров и услуг, млрд долларов, тем же делением.</figcaption>
                <Bars
                  rows={tradeRows.map((row) => ({
                    name: String(row.year),
                    value: billions(row.imp ?? 0),
                    hint: fmtNum(billions(row.imp ?? 0), 2),
                  }))}
                />
              </figure>
            </div>
            <p className="muted small">
              Экспорт: {model.accounts?.expSourceUrl}. Импорт: {model.accounts?.impSourceUrl}. ВВП:{' '}
              {model.accounts?.gdpSourceUrl}. Выпуск «{model.accounts?.release}».
            </p>
          </section>
        ) : null}

        {model.growth && gdpRows.length ? (
          <section className="dossier__section dossier__break">
            <h2>Реальный рост и ВВП в текущих долларах</h2>
            <p>
              Линия — реальный рост, только Замбия, ответ API с lastupdated {model.growth.lastupdated}, снят{' '}
              {model.growth.retrievedAt}. Подписи оси округлены до одного знака. Точные значения — в таблице. Рядом ВВП в
              текущих долларах из записи наблюдения. Это не пересчёт роста в доллары и не курс.
            </p>
            <GrowthLine points={model.growth.points.map((item) => ({ year: item.year, value: item.value }))} />
            <table className="dossier__table">
              <caption>Реальный рост — точное значение API. Изменение ВВП — к предыдущему году, в текущих долларах.</caption>
              <thead>
                <tr>
                  <th>Год</th>
                  <th>Рост, точно</th>
                  <th>Рост, 1 знак</th>
                  <th>ВВП, долларов</th>
                  <th>ВВП к прошлому году</th>
                </tr>
              </thead>
              <tbody>
                {model.growth.points.map((item) => {
                  const gdp = gdpRows.find((row) => row.year === item.year)
                  return (
                    <tr key={item.year}>
                      <td>{item.year}</td>
                      <td>{fmtExact(item.value)}</td>
                      <td>{fmtNum(item.oneDecimal, 1)}</td>
                      <td>{gdp?.gdp == null ? 'нет в записи' : fmtExact(gdp.gdp)}</td>
                      <td>{gdp?.gdpYoy == null ? '—' : `${fmtNum(gdp.gdpYoy, 1)}%`}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            <p className="muted small">
              Атрибуция роста: The World Bank: World Development Indicators, {model.growth.indicatorPage}. Атрибуция ВВП:{' '}
              {model.accounts?.gdpSourceUrl}.
            </p>
          </section>
        ) : null}

        <section className="dossier__section dossier__break">
          <h2>Что не напечатано</h2>
          <ul>
            <li>
              Курс квачи к доллару не входит. Ряд относится к МВФ, коммерческое использование не установлено. Рядом с
              реальным ростом стоит ВВП в текущих долларах, не курс.
            </li>
            <li>
              Резервы в месяцах импорта не считаются и не печатаются. Запас резервов в метаданных идёт от МВФ.
              Импорт товаров и услуг в эту дробь не подставляется: без допущенного запаса частного нет.
            </li>
            <li>
              Кассовое исполнение бюджета не посчитано. В реестре нет закона о финансах Замбии, который можно цитировать
              в платном PDF.
            </li>
            <li>Военные расходы не печатаются: коммерческое использование SIPRI не установлено.</li>
            <li>
              Долларовый итог только товарного экспорта не печатается: это ряд ВТО. Экспорт товаров и услуг из
              национальных счетов его не заменяет.
            </li>
          </ul>
        </section>

        <section className="dossier__section dossier__break">
          <h2>Три вывода</h2>
          <ol className="dossier__conclusions">
            {model.conclusions.map((line) => (
              <li key={line.slice(0, 40)}>{line}</li>
            ))}
          </ol>
          <h2>Границы оценки</h2>
          <ul>
            <li>Индекс товарной концентрации — интервал по трём долям и остатку, не индекс отдельных товаров и не доля меди.</li>
            <li>Пять покупателей и пять поставщиков не дают индекса по всем странам: хвост одной строкой не разложен.</li>
            <li>Сальдо и доля торговли в ВВП — арифметика трёх допущенных рядов национальных счетов, не наблюдение платёжного баланса отдельной строкой.</li>
            <li>Реальный рост и изменение ВВП в текущих долларах не переводятся друг в друга: курса в выпуске нет.</li>
            <li>Курс, касса, резервы в месяцах импорта, военные расходы и долларовый товарный итог не опубликованы числом.</li>
          </ul>
          <h2>Версия и журнал исправлений</h2>
          <p>
            Версия {model.version}. Дата выпуска {model.date}.
          </p>
          <ol>
            <li>
              {model.date}, версия 1. Первая редакция. В PDF вошли выдержка групповых долей UN Comtrade, партнёры BACI
              V202601 и национальные счета WDI: ВВП в текущих долларах, экспорт и импорт товаров и услуг, реальный рост.
              Не вошли SIPRI, ряды МВФ, FAO, ILO, население ООН, товарный итог ВТО и закон о финансах: для Замбии такой
              цитаты в реестре нет.
            </li>
          </ol>
        </section>

        <section className="dossier__section dossier__break">
          <h2>Источники</h2>
          <ul className="dossier__sources">
            <li>
              UN Comtrade, доли топлива, продовольствия, руд и металлов в экспорте, 2021–2024, через запись наблюдения.
              {concentration ? ` ${concentration.sourceUrl}` : ''}
            </li>
            <li>
              UN Comtrade, доли топлива и продовольствия в импорте, 2021–2024. Доля руд и металлов в импорте в записи
              отсутствует.
            </li>
            <li>
              CEPII, BACI V202601, Etalab Open Licence 2.0, покупатели и поставщики 2024.
              {model.exportPartners ? ` ${model.exportPartners.sourceUrl}` : ''}
            </li>
            <li>
              World Bank, World Development Indicators, ВВП NY.GDP.MKTP.CD, экспорт и импорт товаров и услуг
              NE.EXP.GNFS.CD и NE.IMP.GNFS.CD, выпуск «{model.accounts?.release}».{' '}
              {model.accounts?.gdpSourceUrl}
            </li>
            <li>
              World Bank, World Development Indicators, реальный рост NY.GDP.MKTP.KD.ZG, lastupdated{' '}
              {model.growth?.lastupdated}, запрос снят {model.growth?.retrievedAt}. {model.growth?.sourceUrl}
            </li>
          </ul>
        </section>
      </article>
    </div>
  )
}

import { useLocale } from '../i18n/LocaleContext'
import { fmtExact, fmtNum } from '../lib/drcDossier.mjs'
import { dossierFor, type DossierModel } from '../lib/drcDossier.ts'

interface PreviewProps {
  iso3: string
  preview?: boolean
  onClosePreview?: () => void
  onPrint?: () => void
}

function Bars({
  rows,
}: {
  rows: { name: string; value: number; hint?: string }[]
}) {
  const width = 640
  const labelW = 168
  const rowH = 32
  const height = rows.length * rowH + 4
  const max = Math.max(...rows.map((row) => row.value), 1)
  const barW = width - labelW - 72
  return (
    <svg
      className="dossier__chart"
      viewBox={`0 0 ${width} ${height}`}
      role="img"
    >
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

function SamplePages({ model }: { model: DossierModel }) {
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

export function DossierSample({ iso3 }: { iso3: string }) {
  const { locale, t } = useLocale()
  const model = dossierFor(iso3)
  if (!model?.sample) return null
  return (
    <section className="dossier-card">
      <h3>{model.title}</h3>
      {locale === 'en' ? <p className="muted small">{t('dataRuNote')}</p> : null}
      <p className="muted small">
        Версия {model.version}, {model.date}. Две страницы образца: о чём справка, какое в ней одно расхождение и что есть в полном тексте.
      </p>
      <SamplePages model={model} />
    </section>
  )
}

export function DrcDossier({
  iso3,
  preview = false,
  onClosePreview,
  onPrint,
}: PreviewProps) {
  const { locale, t } = useLocale()
  const model = dossierFor(iso3)
  if (!model) return null
  const statute = model.statute
  const concentration = model.concentration
  const partners = model.partners
  const growth = model.growth
  const beside = model.metrics.realGrowthBesideRate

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
          <p className="eyebrow">Платный выпуск · версия {model.version} · {model.date}</p>
          <h1>{model.title}</h1>
          {locale === 'en' ? <p className="muted small">{t('dataRuNote')}</p> : null}
          <p>
            Одна справка по ДР Конго. Текст на русском. Английский перевод карточки и этого досье не делался.
            {model.forSale
              ? ' Выпуск можно предлагать: каждый ряд внутри него классифицирован и допущен реестром в PDF.'
              : ' Выпуск на продажу не выставляется: внутри есть ряд без классификации или без допуска в PDF.'}
          </p>
          <p className="muted small">
            Ряды выпуска: {model.usedSeries.join(', ')}. Кассовое исполнение и резервы в месяцах импорта не посчитаны: допущенного ряда для них нет.
          </p>
        </header>

        <SamplePages model={model} />

        {concentration ? (
          <section className="dossier__section dossier__break">
            <h2>Концентрация товарного экспорта, {concentration.year}</h2>
            <p>
              Три доли взяты из записи наблюдения за {concentration.year} год, направление экспорт, выпуск «{concentration.release}».
              Это выдержка UN Comtrade, не переиздание базы. Ссылка показателя: {concentration.sourceUrl}.
            </p>
            <Bars
              rows={concentration.parts.map((part) => ({
                name: part.name,
                value: part.pct,
                hint: `${fmtNum(part.pct, 1)}%`,
              }))}
            />
            <p>
              Сумма трёх групп {fmtNum(concentration.sum, 1)}%. Остаток {fmtNum(concentration.residual, 1)}% в ряде отдельной группой не опубликован.
              Индекс считается как сумма квадратов долей. Нижняя граница {fmtNum(concentration.lower, 3)} — квадраты только трёх известных долей, остаток как будто распылён до нуля.
              Верхняя граница {fmtNum(concentration.upper, 3)} — тот же остаток как одна корзина. Настоящий индекс по строкам HS между этими границами не лежит обязательно: остаток может состоять из нескольких крупных строк.
              Граница оценки именно в этом: публикуется интервал, не одна точка, и не называется индексом HS.
            </p>
            <p>
              Топливо {fmtNum(concentration.parts[0].pct, 1)}%, продовольствие {fmtNum(concentration.parts[1].pct, 1)}%, руды и металлы {fmtNum(concentration.parts[2].pct, 1)}%.
              Медь и кобальт внутри группы руд и металлов этим рядом не разделяются. Физические тонны и доллары отдельных HS в этот PDF не переносятся: для них нет отдельной допущенной строки реестра.
            </p>
          </section>
        ) : null}

        {partners ? (
          <section className="dossier__section">
            <h2>Партнёры экспорта, BACI {partners.year}</h2>
            <p>
              Доли — запись наблюдения {partners.release}. В файле лежат пять мест, не весь список стран. Сумма пяти мест {fmtNum(partners.topSum, 1)}%, на остальные страны остаётся {fmtNum(partners.tail, 1)}%.
              Индекс по партнёрам из этих пяти чисел не строится: хвост неизвестен построчно.
            </p>
            <Bars
              rows={partners.rows.map((row) => ({
                name: row.name,
                value: row.pct,
                hint: `${fmtNum(row.pct, Number.isInteger(row.pct) ? 0 : 1)}%`,
              }))}
            />
            <p className="muted small">
              Атрибуция: CEPII, BACI V202601, Etalab Open Licence 2.0. {partners.sourceUrl}
            </p>
          </section>
        ) : null}

        {statute ? (
          <section className="dossier__section dossier__break">
            <h2>Бюджет: закон на французском, не касса</h2>
            <p>
              Документ: {statute.document.title}, {statute.document.publisher}, {statute.document.place}, {statute.document.dated}.
              Язык документа — французский. Адрес: {statute.document.url}.
            </p>
            <p>
              Таблица 4.1, печатная страница {statute.table.printedPage}, лист PDF {statute.table.pdfPage}.
              Подпись источника на странице: «{statute.table.sourceLine}».
              В прозе той же страницы закон 2025 собран при росте {fmtNum(statute.prose.growthPct, 1)}%, инфляции {fmtNum(statute.prose.inflationPct, 1)}% и курсе {fmtNum(statute.prose.fxFcPerUsd, 1)} FC за доллар.
              Эти три числа — колонка проекции 2025, не наблюдение.
            </p>
            <table className="dossier__table">
              <caption>Цитата таблицы 4.1, только четыре колонки, которые нужны выпуску</caption>
              <thead>
                <tr>
                  <th>Колонка</th>
                  <th>Рост, %</th>
                  <th>Средний курс, FC за USD</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>2023 historique</td>
                  <td>{fmtNum(statute.columns.y2023.growth, 1)}</td>
                  <td>{fmtNum(statute.columns.y2023.fx, 1)}</td>
                </tr>
                <tr>
                  <td>2024 initial</td>
                  <td>{fmtNum(statute.columns.y2024Initial.growth, 1)}</td>
                  <td>{fmtNum(statute.columns.y2024Initial.fx, 1)}</td>
                </tr>
                <tr>
                  <td>2024 actualisé</td>
                  <td>{fmtNum(statute.columns.y2024Actualise.growth, 1)}</td>
                  <td>{fmtNum(statute.columns.y2024Actualise.fx, 1)}</td>
                </tr>
                <tr>
                  <td>2025 projection</td>
                  <td>{fmtNum(statute.columns.y2025.growth, 1)}</td>
                  <td>{fmtNum(statute.columns.y2025.fx, 1)}</td>
                </tr>
              </tbody>
            </table>
            <p>
              Раздел {statute.totals.section}, печатная страница {statute.totals.printedPage}, лист PDF {statute.totals.pdfPage}.
              Закон 2025: {fmtNum(statute.totals.law2025BillionFc, 1)} млрд FC, в тексте эквивалент {fmtNum(statute.totals.law2025BillionUsdStated, 1)} млрд долларов.
              Принятый бюджет 2024: {fmtNum(statute.totals.voted2024BillionFc, 1)} млрд FC и {fmtNum(statute.totals.voted2024BillionUsdStated, 1)} млрд долларов.
              Текст называет прирост {fmtNum(statute.totals.increasePctStated, 1)}%. Деление разности франков на бюджет 2024 даёт {fmtNum(statute.increase, 1)}%.
            </p>
            <p>
              Деление {fmtNum(statute.totals.law2025BillionFc, 1)} млрд FC на курс проекции {fmtNum(statute.prose.fxFcPerUsd, 1)} даёт {fmtNum(statute.usdFromProjection, 2)} млрд долларов.
              В тексте написано {fmtNum(statute.totals.law2025BillionUsdStated, 1)}. Расхождение — округление эквивалента, не второй источник.
              Для 2024 то же деление на курс колонки initial ({fmtNum(statute.columns.y2024Initial.fx, 1)}) даёт {fmtNum(statute.usdFromInitial, 2)} млрд против написанных {fmtNum(statute.totals.voted2024BillionUsdStated, 1)}.
              Деление на курс колонки actualisé ({fmtNum(statute.columns.y2024Actualise.fx, 1)}) даёт {fmtNum(statute.usdFromActualise, 2)}.
              Доллар в тексте закона ближе к колонке initial. Пересчитывать эквивалент этим выпуском нельзя: цитируется цифра страницы.
            </p>
            <h3>Исполнение бюджета</h3>
            <p>
              Кассовый taux d’exécution в этом PDF не посчитан. На страницах {statute.table.printedPage}–{statute.expenditure.printedPage} лежат кадр и ассигнования, не кассовый отчёт.
              Бюллетень BCC определяет формулу «исполнено / предусмотрено», но коммерческое воспроизведение бюллетеня реестр не допускает, поэтому кассовый процент оттуда не берётся.
              Строки карточки «доходы без грантов» и «расходы, % ВВП» своего URL не имеют и в выпуск не входят.
            </p>
            <p>
              Что посчитано по допущенному тексту, страница {statute.expenditure.printedPage}, лист PDF {statute.expenditure.pdfPage}.
              Текущие расходы {fmtNum(statute.expenditure.currentBillionFc, 1)} млрд FC, инвестиции {fmtNum(statute.expenditure.investmentBillionFc, 1)}, исключительные {fmtNum(statute.expenditure.exceptionalBillionFc, 1)}.
              Сумма трёх блоков {fmtNum(statute.blockSum, 1)} млрд FC. Общий бюджет в тексте — {fmtNum(statute.totals.budgetGeneral2025BillionFc, 1)}.
              Доли от общего бюджета, посчитанные здесь: {statute.shares.map((share) => fmtNum(share, 1)).join('%, ')}%.
              На странице названы {statute.expenditure.statedSharesPct.map((share) => fmtNum(share, 1)).join('%, ')}%.
              Совпадение до одного знака проверяет арифметику ассигнований. Это не доля кассового исполнения.
            </p>
          </section>
        ) : null}

        <section className="dossier__section dossier__keep">
          <h2>Резервы в месяцах импорта</h2>
          <p>
            Показатель FI.RES.TOTL.MO в метаданных WDI идёт от IFS МВФ. Реестр не допускает ряд МВФ в PDF: коммерческое использование не установлено, письма на copyright@imf.org в сборке нет.
            Месяцы импорта не считаются и не печатаются. Импорт товаров и услуг из национальных счетов в эту дробь не подставляется: без допущенного запаса резервов частного нет.
            Наблюдаемый курс PA.NUS.FCRF в этот раздел тоже не входит. Рядом с реальным ростом ниже стоит курс из таблицы закона.
          </p>
        </section>

        {growth && beside ? (
          <section className="dossier__section">
            <h2>Реальный рост рядом с курсом закона</h2>
            <p>
              Первый график — NY.GDP.MKTP.KD.ZG, только ДР Конго, ответ API с lastupdated {growth.lastupdated}, снят {growth.retrievedAt}.
              Подписи точек округлены до одного знака, как поле decimal показателя. Точные значения всех лет — в таблице ниже.
              Второй график — не этот ряд. Это две клетки среднего курса из таблицы закона: 2023 historique и 2024 actualisé. Линия между ними не проводится: это не непрерывный официальный курс и не IFS.
            </p>
            <div className="dossier__charts">
              <figure>
                <figcaption>Реальный рост, % в год. WDI, один знак.</figcaption>
                <GrowthLine points={growth.points} />
              </figure>
              <figure>
                <figcaption>Курс закона, FC за 1 USD. Не IFS.</figcaption>
                <Bars
                  rows={beside.pairs.map((pair) => ({
                    name: String(pair.year),
                    value: pair.lawFx,
                    hint: fmtNum(pair.lawFx, 1),
                  }))}
                />
              </figure>
            </div>
            <table className="dossier__table">
              <caption>
                NY.GDP.MKTP.KD.ZG, только ДР Конго. Точное значение из ответа API; один знак — поле decimal показателя.
              </caption>
              <thead>
                <tr>
                  <th>Год</th>
                  <th>Точное значение</th>
                  <th>Один знак</th>
                </tr>
              </thead>
              <tbody>
                {growth.points.map((point) => (
                  <tr key={point.year}>
                    <td>{point.year}</td>
                    <td>{fmtExact(point.value)}</td>
                    <td>{fmtNum(point.value, point.displayDigits)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <table className="dossier__table">
              <caption>Годы, где есть и наблюдение WDI, и клетка курса в законе</caption>
              <thead>
                <tr>
                  <th>Год</th>
                  <th>WDI, точно</th>
                  <th>WDI, 1 знак</th>
                  <th>Рост в законе</th>
                  <th>Курс закона</th>
                </tr>
              </thead>
              <tbody>
                {beside.pairs.map((pair) => (
                  <tr key={pair.year}>
                    <td>{pair.year}</td>
                    <td>{fmtExact(pair.wdi)}</td>
                    <td>{fmtNum(pair.wdiOneDecimal, 1)}</td>
                    <td>{fmtNum(pair.lawGrowth, 1)}</td>
                    <td>{fmtNum(pair.lawFx, 1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="muted small">
              Атрибуция роста: The World Bank: World Development Indicators, {growth.indicatorPage}.
              Атрибуция курса: {statute?.document.title}, страница {statute?.table.printedPage}.
            </p>
          </section>
        ) : null}

        <section className="dossier__section dossier__break">
          <h2>Три вывода</h2>
          <ol className="dossier__conclusions">
            {model.conclusions.map((line) => (
              <li key={line.slice(0, 40)}>{line}</li>
            ))}
          </ol>
          <h2>Границы оценки</h2>
          <ul>
            <li>Индекс товарной концентрации — интервал по трём долям и остатку, не индекс HS и не оценка меди отдельно от кобальта.</li>
            <li>Пять партнёров BACI не дают индекса по всем странам: хвост в записи наблюдения одной строкой не разложен.</li>
            <li>Курс рядом с ростом — клетка закона о финансах, кадр июля 2024. Это не среднегодовой официальный курс.</li>
            <li>Долларовые эквиваленты бюджета цитируются со страницы. Деление франков на курс закона показано как проверка округления, не как новая оценка.</li>
            <li>Кассовое исполнение и резервы в месяцах импорта не опубликованы числом: ряда с допуском в PDF нет.</li>
            <li>Расхождение роста 2024 года — разные винтажи, не опечатка одной клетки. Цифру закона и точку WDI выпуск не смешивает.</li>
          </ul>
          <h2>Версия и журнал исправлений</h2>
          <p>Версия {model.version}. Дата выпуска {model.date}.</p>
          <ol>
            <li>
              {model.date}, версия 1. Первая редакция. В PDF вошли только UN Comtrade как выдержка групповых долей, BACI V202601, национальные счета WDI по реальному росту и цитата закона о финансах 2025.
              Не вошли SIPRI, ряды IFS и GFS МВФ, FAO, ILO, население ООН, товарный итог ВТО, бюллетень BCC и строки карточки без собственного URL.
            </li>
            <li>
              2026-12-07. Образец на открытой карточке переписан простым языком: страница 1 говорит, о чём выпуск и в чём одно расхождение роста 2024 года, страница 2 — что есть в полном тексте. Числа не менялись. Английский перевод карточки и досье не делался.
            </li>
          </ol>
        </section>
        <section className="dossier__section dossier__break">
          <h2>Источники по странице</h2>
          <ul className="dossier__sources">
            <li>
              UN Comtrade, доли топлива, продовольствия, руд и металлов, 2024, через запись наблюдения WDI.
              {concentration ? ` ${concentration.sourceUrl}` : ''}
            </li>
            <li>
              CEPII, BACI V202601, Etalab Open Licence 2.0, партнёры экспорта 2024.
              {partners ? ` ${partners.sourceUrl}` : ''}
            </li>
            <li>
              World Bank, World Development Indicators, NY.GDP.MKTP.KD.ZG, lastupdated {growth?.lastupdated}, запрос снят {growth?.retrievedAt}.
              {growth ? ` ${growth.sourceUrl}` : ''}
            </li>
            {statute ? (
              <li>
                {statute.document.title}, страницы {statute.table.printedPage}, {statute.totals.printedPage} и {statute.expenditure.printedPage}
                {' '}(листы PDF {statute.table.pdfPage}, {statute.totals.pdfPage}, {statute.expenditure.pdfPage}). {statute.document.url}
              </li>
            ) : null}
          </ul>
        </section>
      </article>
    </div>
  )
}

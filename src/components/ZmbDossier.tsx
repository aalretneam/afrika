import type { ReactNode } from 'react'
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

function releaseYear(release: string | undefined) {
  return release?.match(/20\d{2}/)?.[0] ?? ''
}

function yearSpan(years: number[]) {
  if (!years.length) return ''
  const min = Math.min(...years)
  const max = Math.max(...years)
  return min === max ? String(min) : `${min}–${max}`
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

function Lead({ model }: { model: ZambiaDossier }) {
  const page = model.sample?.pages[0]
  if (!page) return null
  return (
    <>
      {page.paragraphs.map((paragraph) => (
        <p key={paragraph.slice(0, 48)}>{paragraph}</p>
      ))}
    </>
  )
}

function Source({ children }: { children: ReactNode }) {
  return <p className="muted small">Источник: {children}</p>
}

export function ZambiaDossierSample({ iso3 }: { iso3: string }) {
  const model = zambiaDossierFor(iso3)
  if (!model?.sample) return null
  return (
    <section className="dossier-card">
      <p className="eyebrow">Замбия · {ruLongDate(model.date)}</p>
      <h3>{model.title}</h3>
      <Lead model={model} />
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
  const { t } = useLocale()
  const model = zambiaDossierFor(iso3)
  if (!model) return null
  const concentration = model.concentration
  const tradeRows = (model.accounts?.rows ?? []).filter((row) => row.exp != null && row.imp != null)
  const gdpRows = (model.accounts?.rows ?? []).filter((row) => row.gdp != null)
  const wdiYear = releaseYear(model.accounts?.release || concentration?.release)
  const baciYear = releaseYear(model.exportPartners?.release)
  const wdi = `Всемирный банк, World Development Indicators${wdiYear ? `, ${wdiYear}` : ''}`
  const baci = `CEPII, BACI${baciYear ? `, ${baciYear}` : ''}`
  const exportSpan = yearSpan(model.concentrationYears.map((item) => item.year))
  const importSpan = yearSpan(model.importShares.map((item) => item.year))
  const growthSpan = yearSpan((model.growth?.points ?? []).map((item) => item.year))
  const importColumnNames = ['Топливо', 'Продовольствие', 'Руды и металлы'].filter((name) =>
    model.importShares.some((year) => year.cells.some((cell) => cell.name === name && cell.pct != null)),
  )
  const g2024 = model.growth?.points.find((item) => item.year === 2024)
  const supplier = model.importPartners?.rows[0]
  const buyer = model.exportPartners?.rows[0]

  return (
    <div className={`dossier${preview ? ' dossier--preview' : ''}`} data-print-root>
      {preview ? (
        <div className="one-pager__toolbar no-print">
          <p className="muted small">{model.title}</p>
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
          <p className="eyebrow">Замбия · {ruLongDate(model.date)}</p>
          <h1>{model.title}</h1>
          <Lead model={model} />
          <p>
            В 2025 году таможенная статистика показывает другой год и другой учёт, чем покупатели 2024 года на графике
            ниже. Товарный экспорт вырос с 11 275,830 до 13 328,687 млн долларов, на 18,2%. Почти 68,3% прироста
            обеспечили три позиции медной продукции, включая руды и концентраты. Крупнейший покупатель 2024 года в этой
            шапке не заменён: это проверенный срез партнёров, а не декларации 2025 года.
          </p>
        </header>

        <section className="dossier__section">
          <h2>Таможенная статистика, млн долларов</h2>
          <table className="dossier__table">
            <thead>
              <tr>
                <th>Показатель</th>
                <th>2024</th>
                <th>2025</th>
                <th>Год к году</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Экспорт, FOB</td>
                <td>11 275,830</td>
                <td>13 328,687</td>
                <td>+18,2%</td>
              </tr>
              <tr>
                <td>Импорт, CIF</td>
                <td>11 268,011</td>
                <td>13 184,865</td>
                <td>+17,0%</td>
              </tr>
              <tr>
                <td>Сальдо</td>
                <td>+7,819</td>
                <td>+143,822</td>
                <td>+136,003 млн долларов</td>
              </tr>
            </tbody>
          </table>
          <p>
            Стоимость FOB включает погрузку при отправке, CIF — также фрахт и страхование до места ввоза. Для вклада меди
            взяты позиции 7402, 7403 и 2603. Платёжный баланс и национальные счета измеряют другие итоги. Разность между
            ними не равна стоимости услуг.
          </p>
          <Source>Статистический отдел ООН, UN Comtrade, декларации Замбии, редакция HS 2022, 2024 и 2025.</Source>
        </section>

        <section className="dossier__section">
          <h2>Медь и соседние позиции экспорта, 2025</h2>
          <p>
            Нерафинированная и рафинированная медь вместе формируют 65,0% вывоза. Это не доля «руды и металлы» на графике
            состава: та доля шире и относится к 2024 году.
          </p>
          <table className="dossier__table">
            <caption>Стоимость в млн долларов. Доля и масса нетто — за 2025 год.</caption>
            <thead>
              <tr>
                <th>Код</th>
                <th>Позиция</th>
                <th>2024</th>
                <th>2025</th>
                <th>Доля</th>
                <th>Год к году</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>7402</td>
                <td>Медь нерафинированная, аноды</td>
                <td>5 844,5</td>
                <td>6 313,3</td>
                <td>47,4%</td>
                <td>+8,0%</td>
              </tr>
              <tr>
                <td>7403</td>
                <td>Медь рафинированная и сплавы</td>
                <td>1 665,1</td>
                <td>2 354,8</td>
                <td>17,7%</td>
                <td>+41,4%</td>
              </tr>
              <tr>
                <td>2603</td>
                <td>Медные руды и концентраты</td>
                <td>27,0</td>
                <td>271,1</td>
                <td>2,0%</td>
                <td>+902,7%</td>
              </tr>
              <tr>
                <td>2608</td>
                <td>Цинковые руды и концентраты</td>
                <td>116,4</td>
                <td>382,2</td>
                <td>2,9%</td>
                <td>+228,2%</td>
              </tr>
              <tr>
                <td>2716</td>
                <td>Электроэнергия</td>
                <td>278,7</td>
                <td>275,0</td>
                <td>2,1%</td>
                <td>−1,3%</td>
              </tr>
            </tbody>
          </table>
          <p>
            По коду 7402 масса уменьшилась с 621,4 до 612,6 тыс. т, а стоимость тонны по декларациям выросла с 9 406 до
            10 306 долларов. По коду 7403 масса выросла с 180,6 до 243,9 тыс. т. Складывать коды 7402 и 7403 с итогом
            главы 74 нельзя. Сумма трёх медных позиций в 2025 году — 8 939,2 млн долларов, или 67,1% вывоза. Она включает
            руды и концентраты. Строка меди в платёжном балансе использует другую сумму и другой итог товарного экспорта.
          </p>
          <Source>Статистический отдел ООН, UN Comtrade, HS4, 2024 и 2025.</Source>
        </section>

        <section className="dossier__section">
          <h2>Куда сдвинулся учёт экспорта в 2025 году</h2>
          <p>
            В декларациях 2025 года первое место по стоимости заняла Канада: 3 437,6 млн долларов, 25,79%. Из них на
            нерафинированную медь и аноды пришлось 3 128,8 млн, или 91,0%. Экспорт по коду 7402 в Швейцарию сократился с
            3 765,7 до 822,9 млн долларов. Страна торгового учёта может отличаться от страны потребления. Пять лидеров
            экспорта 2025 года — Канада, Швейцария, Сингапур, ДР Конго и Китай — вместе 76,74%, против 81,71% у пятёрки
            2024 года. Пятёрка каждого года определяется заново.
          </p>
          <p>
            Среди поставщиков 2025 года первые пять — ЮАР (24,15%), Китай (20,32%), ОАЭ (7,95%), Индия (4,52%) и Танзания
            (4,00%). ЮАР и Китай вместе — 44,5% стоимости импорта. В розничной фасовке моющих средств, код 340250, на ЮАР
            приходилось 94,6% поставок.
          </p>
          <Source>Статистический отдел ООН, UN Comtrade, партнёры и код 7402, 2024 и 2025.</Source>
        </section>

        {concentration ? (
          <section className="dossier__section">
            <h2>Состав товарного экспорта</h2>
            <Bars
              rows={concentration.parts.map((part) => ({
                name: part.name,
                value: part.pct,
                hint: `${fmtShare(part.pct)}%`,
              }))}
            />
            <Source>
              {wdi}. Доли топлива, продовольствия, руд и металлов в товарном экспорте, {exportSpan}, по данным UN
              Comtrade.
            </Source>
          </section>
        ) : null}

        {model.exportPartners && buyer ? (
          <section className="dossier__section">
            <h2>Покупатели, {model.exportPartners.year}</h2>
            <Bars
              rows={model.exportPartners.rows.map((row) => ({
                name: row.name,
                value: row.pct,
                hint: `${fmtShare(row.pct)}%`,
              }))}
            />
            <Source>{baci}. Пять крупнейших покупателей, {model.exportPartners.year}.</Source>
          </section>
        ) : null}

        {model.importPartners && supplier ? (
          <section className="dossier__section">
            <h2>Поставщики и состав импорта</h2>
            <p>
              Пять крупнейших поставщиков вместе — {fmtShare(model.importPartners.topSum)}%, на остальные страны
              приходится {fmtShare(model.importPartners.tail)}%.
            </p>
            <Bars
              rows={model.importPartners.rows.map((row) => ({
                name: row.name,
                value: row.pct,
                hint: `${fmtShare(row.pct)}%`,
              }))}
            />
            <div className="dossier__charts">
              {importColumnNames.map((name) => {
                const rows = model.importShares
                  .map((year) => {
                    const cell = year.cells.find((item) => item.name === name && item.pct != null)
                    return cell ? { name: String(year.year), value: cell.pct as number, hint: `${fmtShare(cell.pct as number)}%` } : null
                  })
                  .filter((row): row is { name: string; value: number; hint: string } => row != null)
                if (!rows.length) return null
                return (
                  <figure key={name}>
                    <figcaption>{name} в товарном импорте, %.</figcaption>
                    <Bars rows={rows} />
                  </figure>
                )
              })}
            </div>
            <Source>
              {baci}. Пять крупнейших поставщиков, {model.importPartners.year}. Доли топлива и продовольствия в
              товарном импорте за {importSpan} — {wdi}, по данным UN Comtrade.
            </Source>
          </section>
        ) : null}

        {tradeRows.length ? (
          <section className="dossier__section">
            <h2>Товары и услуги рядом с ВВП</h2>
            <div className="dossier__charts">
              <figure>
                <figcaption>Экспорт товаров и услуг, млрд долларов.</figcaption>
                <Bars
                  rows={tradeRows.map((row) => ({
                    name: String(row.year),
                    value: billions(row.exp ?? 0),
                    hint: fmtNum(billions(row.exp ?? 0), 2),
                  }))}
                />
              </figure>
              <figure>
                <figcaption>Импорт товаров и услуг, млрд долларов.</figcaption>
                <Bars
                  rows={tradeRows.map((row) => ({
                    name: String(row.year),
                    value: billions(row.imp ?? 0),
                    hint: fmtNum(billions(row.imp ?? 0), 2),
                  }))}
                />
              </figure>
            </div>
            <Source>{wdi}. ВВП, экспорт и импорт товаров и услуг в текущих долларах.</Source>
          </section>
        ) : null}

        {model.growth && g2024 && gdpRows.length ? (
          <section className="dossier__section">
            <h2>Реальный рост и ВВП в текущих долларах</h2>
            <p>Точное значение реального роста за {g2024.year} год — {fmtExact(g2024.value)}%.</p>
            <GrowthLine points={model.growth.points.map((item) => ({ year: item.year, value: item.value }))} />
            <Source>{wdi}. Реальный рост ВВП{growthSpan ? `, ${growthSpan}` : ''}.</Source>
          </section>
        ) : null}

        <section className="dossier__section">
          <h2>Выводы</h2>
          <ol className="dossier__conclusions">
            {model.conclusions.map((line) => (
              <li key={line.slice(0, 40)}>{line}</li>
            ))}
          </ol>
          <h2>Оговорки</h2>
          <ul>
            <li>
              Индекс концентрации построен по трём группам товаров и остатку, а не по отдельным товарам. Медь внутри
              руд и металлов отдельно не выделена.
            </li>
            <li>Пять покупателей и пять поставщиков — крупнейшие страны года, не полный список партнёров.</li>
            <li>Реальный рост и изменение ВВП в текущих долларах описывают разные вещи.</li>
          </ul>
          <h2>Источники</h2>
          <ul className="dossier__sources">
            <li>
              {wdi}. Доли топлива, продовольствия, руд и металлов в товарном экспорте, {exportSpan}, по данным UN
              Comtrade.
            </li>
            <li>
              {wdi}. Доли топлива и продовольствия в товарном импорте, {importSpan}, по данным UN Comtrade.
            </li>
            <li>
              {baci}. Крупнейшие покупатели и поставщики, {model.exportPartners?.year}. Лицензия Etalab Open Licence
              2.0.
            </li>
            <li>{wdi}. ВВП, экспорт и импорт товаров и услуг в текущих долларах.</li>
            <li>
              {wdi}. Реальный рост ВВП{growthSpan ? `, ${growthSpan}` : ''}.
            </li>
          </ul>
        </section>
      </article>
    </div>
  )
}

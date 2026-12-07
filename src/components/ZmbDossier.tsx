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

function namedPart(parts: { name: string; pct: number }[] | undefined, prefix: string) {
  return parts?.find((part) => part.name.startsWith(prefix)) ?? null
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
  const metalsNow = namedPart(concentration?.parts, 'Руды')
  const fuelNow = namedPart(concentration?.parts, 'Топливо')
  const foodNow = namedPart(concentration?.parts, 'Продоволь')
  const firstExport = model.concentrationYears[0]
  const metalsThen = namedPart(firstExport?.parts, 'Руды')
  const latestTrade = tradeRows[tradeRows.length - 1]
  const g2024 = model.growth?.points.find((item) => item.year === 2024)
  const gdp2024 = gdpRows.find((row) => row.year === 2024)
  const gdp2023 = gdpRows.find((row) => row.year === 2023)
  const importFuelNow = model.importShares
    .find((year) => year.year === model.importPartners?.year)
    ?.cells.find((cell) => cell.name === 'Топливо')
  const importFoodNow = model.importShares
    .find((year) => year.year === model.importPartners?.year)
    ?.cells.find((cell) => cell.name === 'Продовольствие')
  const earliestImport = model.importShares[0]
  const importFuelThen =
    earliestImport && earliestImport.year !== model.importPartners?.year
      ? earliestImport.cells.find((cell) => cell.name === 'Топливо')
      : null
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
        </header>

        {concentration && metalsNow && fuelNow && foodNow ? (
          <section className="dossier__section dossier__break">
            <h2>Состав товарного экспорта</h2>
            <p>
              В {concentration.year} году на руды и металлы пришлось {fmtShare(metalsNow.pct)}%, на
              продовольствие — {fmtShare(foodNow.pct)}%, на топливо — {fmtShare(fuelNow.pct)}%.
            </p>
            {firstExport && metalsThen && firstExport.year !== concentration.year ? (
              <p>
                С {firstExport.year} по {concentration.year} год доля руд и металлов{' '}
                {metalsThen.pct === metalsNow.pct
                  ? `осталась ${fmtShare(metalsNow.pct)}%`
                  : `${metalsThen.pct > metalsNow.pct ? 'снизилась' : 'выросла'} с ${fmtShare(metalsThen.pct)}% до ${fmtShare(metalsNow.pct)}%`}
                .
              </p>
            ) : null}
            <p>
              Нижняя граница индекса за {concentration.year} год, {fmtNum(concentration.lower, 3)}, — сумма
              квадратов трёх известных долей, если остальные {fmtShare(concentration.residual)}% разложены по
              мелким позициям. Верхняя, {fmtNum(concentration.upper, 3)}, — если эти{' '}
              {fmtShare(concentration.residual)}% считать одной группой. Индекс отдельных товаров, включая медь,
              этими границами не измеряется.
            </p>
            <table className="dossier__table">
              <caption>
                Доли топлива, продовольствия, руд и металлов в товарном экспорте и границы индекса концентрации.
              </caption>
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
            <Source>
              {wdi}. Доли топлива, продовольствия, руд и металлов в товарном экспорте, {exportSpan}, по данным UN
              Comtrade.
            </Source>
          </section>
        ) : null}

        {model.exportPartners && buyer ? (
          <section className="dossier__section dossier__break">
            <h2>Покупатели, {model.exportPartners.year}</h2>
            <p>
              Крупнейший покупатель — {buyer.name}, {fmtShare(buyer.pct)}% экспорта. Пять крупнейших покупателей
              вместе — {fmtShare(model.exportPartners.topSum)}%. На остальные страны приходится{' '}
              {fmtShare(model.exportPartners.tail)}%.
            </p>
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
          <section className="dossier__section dossier__break">
            <h2>Поставщики и состав импорта</h2>
            <p>
              Крупнейший поставщик в {model.importPartners.year} году — {supplier.name}, {fmtShare(supplier.pct)}%
              импорта.
              Пять крупнейших поставщиков вместе — {fmtShare(model.importPartners.topSum)}%, на остальные страны
              приходится {fmtShare(model.importPartners.tail)}%.
            </p>
            {importFuelNow?.pct != null && importFoodNow?.pct != null ? (
              <p>
                В товарном импорте {model.importPartners.year} года на топливо приходится{' '}
                {fmtShare(importFuelNow.pct)}%, на продовольствие — {fmtShare(importFoodNow.pct)}%.
                {importFuelThen?.pct != null
                  ? ` В ${earliestImport.year} году доля топлива была ${fmtShare(importFuelThen.pct)}%.`
                  : ''}
              </p>
            ) : null}
            <Bars
              rows={model.importPartners.rows.map((row) => ({
                name: row.name,
                value: row.pct,
                hint: `${fmtShare(row.pct)}%`,
              }))}
            />
            {importColumnNames.length ? (
              <table className="dossier__table">
                <caption>
                  {importColumnNames.length === 2 &&
                  importColumnNames[0] === 'Топливо' &&
                  importColumnNames[1] === 'Продовольствие'
                    ? 'Топливо и продовольствие в товарном импорте, %.'
                    : `${importColumnNames.join(', ')} в товарном импорте, %.`}
                </caption>
                <thead>
                  <tr>
                    <th>Год</th>
                    {importColumnNames.map((name) => (
                      <th key={name}>{name}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {model.importShares.map((year) => (
                    <tr key={year.year}>
                      <td>{year.year}</td>
                      {importColumnNames.map((name) => {
                        const cell = year.cells.find((item) => item.name === name)
                        return <td key={name}>{cell?.pct == null ? '—' : `${fmtShare(cell.pct)}%`}</td>
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : null}
            <Source>
              {baci}. Пять крупнейших поставщиков, {model.importPartners.year}. Доли топлива и продовольствия в
              товарном импорте за {importSpan} — {wdi}, по данным UN Comtrade.
            </Source>
          </section>
        ) : null}

        {tradeRows.length && latestTrade ? (
          <section className="dossier__section dossier__break">
            <h2>Товары и услуги рядом с ВВП</h2>
            <p>
              Экспорт и импорт товаров и услуг, текущие доллары. Сальдо — разница экспорта и импорта. Доля в ВВП —
              их сумма, делённая на ВВП того же года.
            </p>
            <p>
              В {latestTrade.year} году экспорт — {fmtExact(latestTrade.exp ?? 0)} долларов, импорт —{' '}
              {fmtExact(latestTrade.imp ?? 0)}, сальдо — {fmtExact(latestTrade.balance ?? 0)}.
              {latestTrade.openness == null
                ? ''
                : ` Сумма экспорта и импорта — ${fmtNum(latestTrade.openness, 1)}% ВВП.`}
            </p>
            <table className="dossier__table">
              <caption>
                Текущие доллары. Сальдо — экспорт минус импорт. Доля в ВВП — сумма экспорта и импорта к ВВП того же
                года.
              </caption>
              <thead>
                <tr>
                  <th>Год</th>
                  <th>Экспорт</th>
                  <th>Импорт</th>
                  <th>Сальдо</th>
                  <th>ВВП</th>
                  <th>Доля в ВВП</th>
                </tr>
              </thead>
              <tbody>
                {tradeRows.map((row) => (
                  <tr key={row.year}>
                    <td>{row.year}</td>
                    <td>{fmtExact(row.exp ?? 0)}</td>
                    <td>{fmtExact(row.imp ?? 0)}</td>
                    <td>{fmtExact(row.balance ?? 0)}</td>
                    <td>{row.gdp == null ? '—' : fmtExact(row.gdp)}</td>
                    <td>{row.openness == null ? '—' : `${fmtNum(row.openness, 1)}%`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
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
          <section className="dossier__section dossier__break">
            <h2>Реальный рост и ВВП в текущих долларах</h2>
            <p>
              Реальный рост ВВП{growthSpan ? `, ${growthSpan}` : ''}. В {g2024.year} году точное значение —{' '}
              {fmtExact(g2024.value)}%, на один знак {fmtNum(g2024.oneDecimal, 1)}%.
            </p>
            {gdp2024?.gdp != null && gdp2023?.gdp != null && gdp2024.gdpYoy != null ? (
              <p>
                ВВП в текущих долларах в {gdp2024.year} году — {fmtExact(gdp2024.gdp)}. В {gdp2023.year} году он был{' '}
                {fmtExact(gdp2023.gdp)}: {gdp2024.gdpYoy < 0 ? 'снижение' : 'рост'} на{' '}
                {fmtNum(Math.abs(gdp2024.gdpYoy), 1)}%. Реальный рост и изменение долларового ВВП друг в друга не
                пересчитываются.
              </p>
            ) : null}
            <GrowthLine points={model.growth.points.map((item) => ({ year: item.year, value: item.value }))} />
            <table className="dossier__table">
              <caption>
                Реальный рост — точное значение и округление до одного знака. Изменение ВВП — к предыдущему году, в
                текущих долларах.
              </caption>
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
                      <td>{gdp?.gdp == null ? '—' : fmtExact(gdp.gdp)}</td>
                      <td>{gdp?.gdpYoy == null ? '—' : `${fmtNum(gdp.gdpYoy, 1)}%`}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            <Source>{wdi}. Реальный рост ВВП{growthSpan ? `, ${growthSpan}` : ''}.</Source>
          </section>
        ) : null}

        <section className="dossier__section dossier__break">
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
            <li>Сальдо и доля торговли в ВВП посчитаны из экспорта, импорта и ВВП за тот же год.</li>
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

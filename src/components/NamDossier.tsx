import type { ReactNode } from 'react'
import { useLocale } from '../i18n/LocaleContext'
import { NAM_ISSUE_LABEL } from '../content/namIssue'
import growthFile from '../data/nam-wdi-real-growth.json'

interface PreviewProps {
  iso3: string
  preview?: boolean
  onClosePreview?: () => void
  onPrint?: () => void
}

function Source({ children }: { children: ReactNode }) {
  return <p className="muted small">Источник: {children}</p>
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
        {max.toFixed(1).replace('.', ',')}
      </text>
      <text x={4} y={padT + innerH} className="dossier__chart-label">
        {min.toFixed(1).replace('.', ',')}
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

/** Справка: сырьё и внешняя торговля Намибии. SIPRI, курс и бюджет в этот выпуск не входят. */
export function NamDossier({ iso3, preview = false, onClosePreview, onPrint }: PreviewProps) {
  const { t } = useLocale()
  if (iso3 !== 'NAM') return null
  const growth = ((growthFile.api?.[1] ?? []) as { date?: string; value?: number | null; countryiso3code?: string }[])
    .filter((row) => row.countryiso3code === 'NAM' && row.value != null && row.date)
    .map((row) => ({ year: Number(row.date), value: row.value as number }))
    .sort((a, b) => a.year - b.year)

  return (
    <div className={`dossier${preview ? ' dossier--preview' : ''}`} data-print-root>
      {preview ? (
        <div className="one-pager__toolbar no-print">
          <p className="muted small">Сырье и внешняя торговля Намибии. Печать или сохранение в PDF.</p>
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
          <p className="eyebrow">Намибия · {NAM_ISSUE_LABEL}</p>
          <h1>Сырье и внешняя торговля</h1>
          <p>
            В 2024 году руды и металлы составили 32,3% товарного экспорта, в 2025 году - 33,5%. Крупнейший покупатель в
            BACI 2024 - Китай, 22,8%. Крупнейший поставщик импорта в том же срезе - ЮАР, 39,0%.
          </p>
          <p>
            Уран, алмазы и рыба дают валюту. Нефть в этот ряд не входит: промышленной добычи нет. Оценка SIPRI, курс и
            бюджет в этот выпуск не входят.
          </p>
        </header>

        <section className="dossier__section">
          <h2>Концентрация товарного экспорта</h2>
          <table className="dossier__table">
            <thead>
              <tr>
                <th>Группа</th>
                <th>2024</th>
                <th>2025</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Руды и металлы</td>
                <td>32,3%</td>
                <td>33,5%</td>
              </tr>
              <tr>
                <td>Продовольствие</td>
                <td>28,0%</td>
                <td>нет данных в этой ячейке</td>
              </tr>
              <tr>
                <td>Топливо</td>
                <td>1,3%</td>
                <td>1,2%</td>
              </tr>
            </tbody>
          </table>
          <p>
            Доли 2024 года взяты с карточки, ряд Всемирного банка / зеркало Comtrade. Доли 2025 года по рудам и топливу
            сняты с API Всемирного банка 18.12.2026. Уран и алмазы внутри группы руд и металлов этим рядом не разделяются.
          </p>
          <Source>
            <a href="https://data.worldbank.org/indicator/TX.VAL.MMTL.ZS.UN">руды и металлы</a>,{' '}
            <a href="https://data.worldbank.org/indicator/TX.VAL.FUEL.ZS.UN">топливо</a>,{' '}
            <a href="https://data.worldbank.org/indicator/TX.VAL.FOOD.ZS.UN">продовольствие</a>.
          </Source>
        </section>

        <section className="dossier__section">
          <h2>Партнёры, BACI 2024</h2>
          <p>
            Доли - запись карточки, BACI V202601, без строки World. Сумма пяти мест экспорта: 22,8 + 15,5 + 12,1 + 8,8 +
            6,3 = 65,5%. На остальные страны остаётся 34,5%. Индекс по партнёрам из этих пяти чисел не строится.
          </p>
          <table className="dossier__table">
            <thead>
              <tr>
                <th>Экспорт</th>
                <th>Доля</th>
                <th>Сумма</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Китай</td>
                <td>22,8%</td>
                <td>1,83 млрд долларов</td>
              </tr>
              <tr>
                <td>ЮАР</td>
                <td>15,5%</td>
                <td>1,25 млрд долларов</td>
              </tr>
              <tr>
                <td>Ботсвана</td>
                <td>12,1%</td>
                <td>972,7 млн долларов</td>
              </tr>
              <tr>
                <td>Бельгия</td>
                <td>8,8%</td>
                <td>704,8 млн долларов</td>
              </tr>
              <tr>
                <td>Замбия</td>
                <td>6,3%</td>
                <td>507,7 млн долларов</td>
              </tr>
            </tbody>
          </table>
          <table className="dossier__table">
            <thead>
              <tr>
                <th>Импорт</th>
                <th>Доля</th>
                <th>Сумма</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>ЮАР</td>
                <td>39,0%</td>
                <td>3,62 млрд долларов</td>
              </tr>
              <tr>
                <td>Китай</td>
                <td>10,7%</td>
                <td>988,8 млн долларов</td>
              </tr>
              <tr>
                <td>Замбия</td>
                <td>3,9%</td>
                <td>365,2 млн долларов</td>
              </tr>
              <tr>
                <td>ОАЭ</td>
                <td>3,4%</td>
                <td>316,2 млн долларов</td>
              </tr>
              <tr>
                <td>Индия</td>
                <td>3,2%</td>
                <td>299,7 млн долларов</td>
              </tr>
            </tbody>
          </table>
          <Source>
            BACI V202601, 2024, запись карточки Намибии. CEPII.
          </Source>
        </section>

        <section className="dossier__section">
          <h2>Уран: тонны, не доллары</h2>
          <p>
            World Nuclear Association: Намибия добыла 7 333 т урана в 2024 году, около 12% мировой добычи. По рудникам в
            тоннах урана: Husab 4 437, Rössing 2 205, Langer Heinrich 691. USGS повторяет страновой итог 7 333 т и отдельно
            приводит оксид из обзора Chamber of Mines: Husab около 5 232 т, Rössing 2 600 т, Langer Heinrich 814 т. Тонны
            урана и тонны оксида - разные меры.
          </p>
          <Source>
            <a href="https://world-nuclear.org/information-library/country-profiles/countries-g-n/Namibia">
              WNA, Uranium in Namibia
            </a>
            . <a href="https://www.usgs.gov/centers/national-minerals-information-center/namibia">USGS, Namibia</a>.
          </Source>
        </section>

        <section className="dossier__section">
          <h2>Реальный рост рядом с торговлей</h2>
          <p>
            Ряд Всемирного банка NY.GDP.MKTP.KD.ZG, выгрузка 18.12.2026, обновление источника 16.12.2026. За 2025 год
            1,73018153869818%. NSA в тот же год даёт 1,7%.
          </p>
          {growth.length >= 2 ? <GrowthLine points={growth} /> : null}
          <Source>
            <a href="https://data.worldbank.org/indicator/NY.GDP.MKTP.KD.ZG">Всемирный банк, реальный рост</a>.
          </Source>
        </section>
      </article>
    </div>
  )
}

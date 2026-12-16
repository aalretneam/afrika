import { useState, useEffect } from 'react'
import type { CivilMarket } from '../content/zmbMarkets'
import type { CivilProject } from '../content/zmbProjects'
import { AnalyticsRequest } from '../components/AnalyticsRequest'
import { amount, dateRu, dollars, number, pct, stats, type Mode, type Pack } from './model'
import { chooseMarkets, contextFor, countryName, free, itemId, itemLabel, type Item } from './catalog'
import { investmentUse } from './research'
import { Evidence } from './Evidence'

type Props = {
  pack: Pack
  mode: Mode
  open: (item: Item) => void
  calc: (item: Item) => void
  track: (item: Item) => void
  watched: string[]
  focus?: string
}
function Actions({ props, item }: { props: Props; item: Item }) {
  const seen = props.watched.includes(itemId(item))
  return (
    <div className="bi-buttons bi-noprint">
      <button type="button" className="btn bi-primary" onClick={() => props.calc(item)}>
        {props.mode === 'invest' ? 'Рассчитать окупаемость' : 'Рассчитать поставку'} ↗
      </button>
      <button type="button" className="btn" onClick={() => props.track(item)}>
        {seen ? '✓ В наблюдении' : '＋ Наблюдать'}
      </button>
      <AnalyticsRequest
        label="Заказать анализ"
        prefillCountry={countryName(props.pack.country)}
        prefillNeed={
          'Интересует ' +
          itemLabel(item) +
          '. Прошу оценить ' +
          (props.mode === 'invest'
            ? 'спрос, затраты на запуск и окупаемость.'
            : 'спрос, условия ввоза и полную стоимость поставки.')
        }
      />
    </div>
  )
}

function MarketDetail({ m, props }: { m: CivilMarket; props: Props }) {
  const { last, growth, previous, mass, unit, cagr, base, unusualWeight } = stats(m)
  const peak = Math.max(1, ...m.series.map((v) => v.usd))
  const peers = Object.values(free)
    .map((p) => ({ c: p.country, m: p.markets.find((x) => x.hs === m.hs) }))
    .filter((x) => x.c !== props.pack.country && x.m && stats(x.m).last.year === last.year)
  const related = props.pack.projects.filter((pr) => contextFor(m.hs).includes(pr.sector))
  return (
    <article className="bi-paper bi-detail" id="bi-detail">
      <div className="bi-overline">
        HS {m.hs} · {m.sector}
      </div>
      <h2>{m.name}</h2>
      <div className="bi-metrics">
        <div>
          <span>Ввоз · {last.year}</span>
          <strong>{amount(last.usd)}</strong>
        </div>
        <div>
          <span>За год, USD</span>
          <strong>{pct(growth)}</strong>
        </div>
        <div>
          <span>Масса за год</span>
          <strong>
            {pct(mass)}
            {unusualWeight ? ' *' : ''}
          </strong>
        </div>
      </div>
      {unusualWeight && (
        <p className="bi-label">
          * Стоимость килограмма изменилась минимум втрое. До оценки спроса проверьте вес и состав
          поставок.
        </p>
      )}
      <div className="bi-thesis">
        <b>{props.mode === 'invest' ? 'Инвестиционная гипотеза' : 'Что проверить до сделки'}</b>
        <p>{props.mode === 'invest' ? investmentUse(m.hs) : m.check}</p>
      </div>
      <Actions props={props} item={m} />
      <h3>Импорт в текущих долларах</h3>
      {m.series.map((v) => (
        <div className="bi-bar" key={v.year}>
          <span>{v.year}</span>
          <div>
            <i style={{ width: (v.usd / peak) * 100 + '%' }} />
          </div>
          <b>{amount(v.usd)}</b>
        </div>
      ))}
      <p className="bi-small">{m.note}</p>
      <dl className="bi-breakdown">
        <div>
          <dt>Масса нетто · {last.year}</dt>
          <dd>
            {last.kg === null
              ? 'н/д'
              : number(last.kg / 1000, 2) + ' т' + (last.estimated ? ' · оценка' : '')}
          </dd>
        </div>
        <div>
          <dt>Средняя стоимость ввоза</dt>
          <dd>{unit === null ? 'н/д' : dollars(unit, 3) + '/кг'}</dd>
        </div>
        {base && (
          <div>
            <dt>
              Среднегодовой рост в USD · {base.year}–{last.year}
            </dt>
            <dd>{pct(cagr)}</dd>
          </div>
        )}
      </dl>
      {(previous?.estimated || last.estimated || mass === null) && (
        <p className="bi-small">
          Динамика массы скрыта при пропуске, нулевой базе или оценочном весе. Цена за кг выводится
          только при измеренной массе.
        </p>
      )}
      <h3>Происхождение импорта · {last.year}</h3>
      {m.partners.length ? (
        m.partners.map((partner, i) => (
          <div className="bi-bar bi-partner" key={partner.name + i}>
            <span>{partner.name}</span>
            <div>
              <i style={{ width: partner.share + '%' }} />
            </div>
            <b>{pct(partner.share, false)}</b>
          </div>
        ))
      ) : (
        <p>Подтверждённых долей нет.</p>
      )}
      <p className="bi-small">
        Стран и территорий — {m.supplierCount ?? 'н/д'}. Индекс концентрации HHI —{' '}
        {m.hhi === null ? 'н/д' : number(m.hhi, 0)} из 10 000. Чем выше индекс, тем больше зависимость от
        нескольких направлений. Компании по этим данным не определяются.
      </p>
      {peers.length > 0 && (
        <>
          <h3>Этот же код в открытых странах</h3>
          {peers.map(({ c, m: peer }) => (
            <a
              key={c}
              className="bi-linked"
              href={'/business?country=' + c + '&item=hs-' + m.hs + '&mode=' + props.mode}
            >
              <span>
                {countryName(c)} · {last.year}
              </span>
              <b>{amount(stats(peer!).last.usd)} ↗</b>
            </a>
          ))}
        </>
      )}
      {related.length > 0 && (
        <>
          <h3>Проекты смежной отрасли</h3>
          <p className="bi-small">Тематическое совпадение. Закупка этого товара не подтверждена.</p>
          {related.map((pr) => (
            <button type="button" className="bi-linked" key={pr.id} onClick={() => props.open(pr)}>
              {pr.name} ↗
            </button>
          ))}
        </>
      )}
      {props.pack.country === 'ZMB' && (
        <Evidence
          entry={['841370', '842482', '843710', '843351', '843780'].includes(m.hs) ? 'water' : 'credit'}
        />
      )}
      <div className="bi-links">
        <a href={m.url} target="_blank" rel="noreferrer">
          UN Comtrade · {last.year} ↗
        </a>
        {m.seriesUrl && (
          <a href={m.seriesUrl} target="_blank" rel="noreferrer">
            Предыдущий год ↗
          </a>
        )}
        {m.partnerUrl && (
          <a href={m.partnerUrl} target="_blank" rel="noreferrer">
            Партнёры ↗
          </a>
        )}
      </div>
      <p className="bi-small">
        Таможенная стоимость ввоза не показывает размер розничного рынка или прибыль. Источник — UN
        Comtrade, расчёты редакции.
      </p>
    </article>
  )
}

// A filtered list can change the visible item without a click. Keep the calculator in sync.
function useSelection<T extends Item>(items: T[], { focus, open }: Props) {
  const selected = items.find((item) => itemId(item) === focus) ?? items[0]
  useEffect(() => {
    if (selected && itemId(selected) !== focus) open(selected)
  }, [selected, focus, open])
  return selected
}

export function Markets(props: Props) {
  const [query, setQuery] = useState('')
  const [sector, setSector] = useState('')
  const [sort, setSort] = useState('size')
  const [more, setMore] = useState(false)
  const rows = chooseMarkets(props.pack.markets, query, sector, sort, more)
  const selected = useSelection(rows, props)
  const sectors = [...new Set(props.pack.markets.map((m) => m.sector))]
  const show = (item: Item) => {
    props.open(item)
    if (window.matchMedia('(max-width: 850px)').matches)
      requestAnimationFrame(() =>
        document.getElementById('bi-detail')?.scrollIntoView({ block: 'start' }),
      )
  }
  return (
    <div className="bi-layout">
      <section className="bi-paper bi-list">
        <h2>Поиск товарных ниш</h2>
        <div className="bi-fields">
          <label>
            Товар или код HS
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Название или код"
            />
          </label>
          <label>
            Отрасль
            <select value={sector} onChange={(e) => setSector(e.target.value)}>
              <option value="">Все отрасли</option>
              {sectors.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="bi-sort">
          <label>
            Сортировка
            <select value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="size">Объём ввоза</option>
              <option value="growth">Рост в долларах</option>
              <option value="mass">Рост массы</option>
              <option value="hhi">Низкая концентрация</option>
            </select>
          </label>
          <label className="bi-check">
            <input type="checkbox" checked={more} onChange={(e) => setMore(e.target.checked)} /> Растут и
            сумма, и масса
          </label>
        </div>
        <div className="bi-legend">
          <span>
            Найдено {rows.length} из {props.pack.markets.length}
          </span>
          <span>Импорт</span>
          <span>За год</span>
        </div>
        {rows.map((m) => {
          const r = stats(m)
          return (
            <button
              className="bi-market"
              aria-pressed={selected === m}
              onClick={() => show(m)}
              type="button"
              key={m.hs}
            >
              <span>
                {m.name}
                <small>
                  {props.watched.includes(itemId(m)) ? '★ ' : ''}HS {m.hs} · {r.last.year}
                </small>
              </span>
              <b>{amount(r.last.usd)}</b>
              <b className={(r.growth ?? 0) > 0 ? 'bi-positive' : ''}>{pct(r.growth)}</b>
            </button>
          )
        })}
        {!selected && (
          <button
            type="button"
            className="btn"
            onClick={() => {
              setQuery('')
              setMore(false)
              setSector('')
            }}
          >
            Сбросить фильтры
          </button>
        )}
        <p className="bi-small">
          Выборка гражданских товаров. Пропуски отмечены «н/д». Фильтр роста исключает оценочный вес и
          изменение стоимости килограмма в три раза и более за год.
        </p>
        {props.pack.country === 'ZMB' && props.mode === 'trade' && (
          <button
            type="button"
            className="bi-linked"
            onClick={() => props.calc(props.pack.markets.find((m) => m.hs === '340250')!)}
          >
            Пример расчёта поставки моющих средств ↗
          </button>
        )}
      </section>
      {selected ? (
        <MarketDetail key={selected.hs} m={selected} props={props} />
      ) : (
        <p role="status">Измените условия поиска, чтобы увидеть другие позиции.</p>
      )}
    </div>
  )
}

export function Projects(props: Props) {
  const [sector, setSector] = useState('')
  const [stage, setStage] = useState('')
  const list = props.pack.projects
  const matches = list
    .filter((x) => (!sector || sector === x.sector) && (!stage || stage === x.stage))
    .sort((a, b) => b.date.localeCompare(a.date))
  const active = useSelection(matches, props)
  return (
    <div className="bi-layout">
      <section className="bi-paper bi-list">
        <h2>Проекты и финансирование</h2>
        <div className="bi-fields">
          {(['sector', 'stage'] as const).map((k) => (
            <label key={k}>
              {k === 'sector' ? 'Отрасль' : 'Стадия'}
              <select
                value={k === 'sector' ? sector : stage}
                onChange={(e) => (k === 'sector' ? setSector : setStage)(e.target.value)}
              >
                <option value="">Все</option>
                {[...new Set(list.map((x) => x[k]))].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
          ))}
        </div>
        <p className="bi-small">
          Показано {matches.length} из {list.length}. Стадия на дату источника. Объявление о
          финансировании не означает открытия закупки.
        </p>
        {matches.map((pr) => (
          <button
            type="button"
            key={pr.id}
            className="bi-project"
            aria-pressed={active === pr}
            onClick={() => {
              props.open(pr)
              if (window.matchMedia('(max-width: 850px)').matches)
                requestAnimationFrame(() => document.getElementById('bi-project')?.scrollIntoView())
            }}
          >
            <small>
              {pr.sector} · {dateRu(pr.date)}
            </small>
            <b>
              {props.watched.includes(itemId(pr)) ? '★ ' : ''}
              {pr.name}
            </b>
            <span>{pr.stage}</span>
          </button>
        ))}
        {!matches.length && (
          <button
            type="button"
            className="btn"
            onClick={() => {
              setStage('')
              setSector('')
            }}
          >
            Сбросить фильтры
          </button>
        )}
      </section>
      {active ? (
        <ProjectDetail key={active.id} item={active} props={props} />
      ) : (
        <p>Для выбранных условий нет проектов.</p>
      )}
    </div>
  )
}
function ProjectDetail({ item: p, props }: { item: CivilProject; props: Props }) {
  return (
    <article className="bi-paper bi-detail" id="bi-project">
      <div className="bi-overline">{p.location}</div>
      <h2>{p.name}</h2>
      <div className="bi-label">
        {p.stage} · {dateRu(p.date)}
      </div>
      <p>{p.summary}</p>
      <h3>{p.amountUSD !== null ? amount(p.amountUSD) : 'Сумма не объявлена'}</h3>
      <p>{p.amountLabel}</p>
      <p>
        <b>Организации. </b>
        {p.sponsor}
      </p>
      <p>
        <b>Сроки. </b>
        {p.timeline}
      </p>
      <div className="bi-thesis">
        <b>Возможная ниша</b>
        <p>{p.opportunity}</p>
      </div>
      <p>
        <b>До решения. </b>
        {p.check}
      </p>
      <div className="bi-links">
        <a href={p.url} target="_blank" rel="noreferrer">
          {p.source} ↗
        </a>
      </div>
      <Actions props={props} item={p} />
      {props.pack.country === 'ZMB' && (
        <Evidence
          entry={
            p.sector === 'Логистика' ? 'roads' : p.sector === 'Сельское хозяйство' ? 'water' : 'region'
          }
          expanded
        />
      )}
    </article>
  )
}

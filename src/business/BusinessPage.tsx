import { useEffect, useState } from 'react'
import { AnalyticsRequest } from '../components/AnalyticsRequest'
import { AtlasHeader } from '../components/AtlasHeader'
import { useAccess, offline } from '../account/Access'
import { CountryCover, LicensedEdition } from './Edition'
import {
  BriefcaseBusiness,
  Building2,
  Calculator,
  ChartNoAxesCombined,
  BookOpenText,
  Bookmark,
  PackageSearch,
  Landmark,
  Ship,
  Gavel,
} from 'lucide-react'
import { VisitBeacon } from '../components/VisitBeacon'
import {
  africa,
  countryName,
  free,
  isFree,
  itemId,
  itemLabel,
  observe,
  readWatch,
  watchAlert,
  type Item,
  type Watched,
  type Snapshot,
} from './catalog'
import { dateRu, dollars, fingerprint, pct, starting, type Mode, type Pack } from './model'
import { evaluate, initialValues, stringifyFields, targets, readFields, type Values } from './scenarios'
import { Markets, Projects } from './Explorer'
import { Finance, Inputs } from './Finance'
import { Evidence } from './Evidence'
import { Tenders } from './Tenders'
import { EntryGuide } from './EntryGuide'
import { RussiaZambia } from './RussiaZambia'
import { RussiaDrc } from './RussiaDrc'
import { RussiaNamibia } from './RussiaNamibia'
import './business.css'
import './edition.css'

const views = {
  markets: 'Товарные ниши',
  projects: 'Проекты',
  tenders: 'Тендеры',
  entry: 'Механика ввоза',
  russia: 'РФ-Замбия',
  finance: 'Расчёт',
  watch: 'Наблюдение',
  research: 'Обзоры ОЭСР',
}
type View = keyof typeof views
const icons = {
  markets: PackageSearch,
  projects: Building2,
  tenders: Gavel,
  entry: Ship,
  russia: Landmark,
  finance: Calculator,
  watch: Bookmark,
  research: BookOpenText,
}
const packViews: View[] = ['tenders', 'entry', 'russia']
const hasPackViews = (iso: string) => iso === 'ZMB' || iso === 'COD' || iso === 'NAM'
function Workspace({ pack, licensed }: { pack: Pack; licensed: boolean }) {
  const iso = pack.country
  const params = new URLSearchParams(location.search)
  const req = params.get('view') ?? ''
  const [view, setView] = useState<View>(() =>
    Object.hasOwn(views, req) &&
    (req !== 'research' || iso === 'ZMB') &&
    (!packViews.includes(req as View) || hasPackViews(iso))
      ? (req as View)
      : 'markets',
  )
  const [mode, setMode] = useState<Mode>(params.get('mode') === 'invest' ? 'invest' : 'trade')
  const items: Item[] = [...pack.markets, ...pack.projects]
  const [focus, setFocus] = useState(
    params.get('item') ?? (iso === 'ZMB' && view === 'markets' ? 'hs-842482' : ''),
  )
  const active =
    items.find((i) => itemId(i) === focus) ?? (view === 'projects' ? pack.projects[0] : pack.markets[0])
  const localKey = 'arm-business-v1-' + iso
  const [watch, setWatch] = useState<Watched[]>(() => (licensed ? [] : readWatch(localKey)))
  const [limited, setLimited] = useState(false)
  const [drafts, setDrafts] = useState<Record<string, Values>>({})
  const [criteria, setCriteria] = useState({
    trade: stringifyFields(starting),
    invest: stringifyFields({ ...starting, period: 36 }),
  })
  const [onlyFit, setOnlyFit] = useState(false)
  const [common, setCommon] = useState(false)
  const id = itemId(active)
  const example = iso === 'ZMB' && id === 'hs-340250'
  const snapshot: Snapshot = {
    mode,
    values: drafts[mode + id] ?? initialValues(mode, example),
    limits: criteria[mode],
  }
  const index = new Map(items.map((item) => [itemId(item), item]))
  const alerts = watch.filter((w) => watchAlert(w, index.get(w.id)))
  const saved = watch.find((w) => w.id === id)?.scenario
  const updateWatch = (next: Watched[]) => {
    setWatch(next)
    if (!licensed)
      try {
        localStorage.setItem(localKey, JSON.stringify(next))
        setLimited(false)
      } catch {
        setLimited(true)
      }
  }
  function navigate(v: View, item?: Item) {
    if (item) setFocus(itemId(item))
    if (view !== v) {
      if (!offline) window.history.pushState(null, '', location.href)
      window.scrollTo(0, 0)
    }
    setView(v)
  }
  useEffect(() => {
    const q = new URLSearchParams({ country: iso, view, mode })
    if (focus && !licensed) q.set('item', focus)
    if (offline) return
    window.history.replaceState(null, '', '/business?' + q.toString())
  }, [iso, view, mode, focus, licensed])
  useEffect(() => {
    function restore() {
      const query = new URLSearchParams(location.search)
      const next = query.get('view') ?? ''
      if (
        Object.hasOwn(views, next) &&
        (next !== 'research' || iso === 'ZMB') &&
        (!packViews.includes(next as View) || hasPackViews(iso))
      )
        setView(next as View)
      setMode(query.get('mode') === 'invest' ? 'invest' : 'trade')
      if (!licensed) setFocus(query.get('item') ?? '')
    }
    window.addEventListener('popstate', restore)
    return () => window.removeEventListener('popstate', restore)
  }, [iso, licensed])
  function keep(item: Item, scenario?: Snapshot) {
    const row = observe(item, pack.asOf, scenario)
    updateWatch([row, ...watch.filter((x) => x.id !== row.id)])
  }
  const explorer = {
    pack,
    mode,
    focus,
    watched: watch.map((w) => w.id),
    open: (item: Item) => navigate('hs' in item ? 'markets' : 'projects', item),
    calc: (item: Item) => navigate('finance', item),
    track: (item: Item) => {
      if (watch.some((w) => w.id === itemId(item))) {
        setOnlyFit(false)
        navigate('watch', item)
      } else keep(item)
    },
  }
  const invest = mode === 'invest'
  const compared = watch
    .filter((w) => !common || w.scenario?.mode === mode)
    .map((w) => {
      const s = w.scenario
      const calc = s && evaluate(s.mode, s.values, common ? criteria[mode] : s.limits)
      return { w, s, calc }
    })
    .filter(({ calc }) => !onlyFit || calc?.result.match)
  if (common)
    compared.sort((a, b) => (b.calc?.result.margin ?? -Infinity) - (a.calc?.result.margin ?? -Infinity))
  return (
    <>
      <CountryCover iso={iso} pack={pack} />
      <div className="edition-nav bi-noprint">
        <div className="atlas-bound">
          <nav className="bi-tabs" aria-label="Разделы возможностей">
            {(Object.keys(views) as View[])
              .filter((v) => (v !== 'research' || iso === 'ZMB') && (!packViews.includes(v) || hasPackViews(iso)))
              .map((v) => {
                const Icon = icons[v]
                const n =
                  v === 'markets'
                    ? pack.markets.length
                    : v === 'projects'
                      ? pack.projects.length
                      : v === 'watch'
                        ? watch.length
                        : 0
                return (
                  <button
                    type="button"
                    key={v}
                    aria-current={view === v ? 'page' : undefined}
                    onClick={() => navigate(v, v === 'finance' ? active : undefined)}
                  >
                    <Icon size={17} />
                    <span>
                      {v === 'finance'
                        ? invest
                          ? 'Окупаемость'
                          : 'Расчёт сделки'
                        : v === 'russia' && iso === 'COD'
                          ? 'РФ-ДРК'
                          : v === 'russia' && iso === 'NAM'
                            ? 'РФ-Намибия'
                            : views[v]}
                    </span>
                    {n > 0 && <small>{n}</small>}
                    {v === 'watch' && alerts.length > 0 && (
                      <b aria-label={'Сигналов ' + alerts.length}>{alerts.length}</b>
                    )}
                  </button>
                )
              })}
          </nav>
          <div className="bi-switch" role="group" aria-label="Роль">
            <button type="button" onClick={() => setMode('trade')} aria-pressed={!invest}>
              <BriefcaseBusiness size={16} />
              Поставщик
            </button>
            <button type="button" onClick={() => setMode('invest')} aria-pressed={invest}>
              <ChartNoAxesCombined size={17} />
              Инвестор
            </button>
          </div>
        </div>
      </div>
      <div className="bi-page">
        {limited && (
          <p role="status">Браузер заблокировал сохранение. Данные останутся только на этой странице.</p>
        )}
        {view === 'markets' && <Markets {...explorer} />}
        {view === 'projects' && <Projects {...explorer} />}
        {view === 'tenders' && hasPackViews(iso) && <Tenders country={iso} />}
        {view === 'entry' && hasPackViews(iso) && <EntryGuide country={iso} />}
        {view === 'russia' && iso === 'ZMB' && <RussiaZambia />}
        {view === 'russia' && iso === 'COD' && <RussiaDrc />}
        {view === 'russia' && iso === 'NAM' && <RussiaNamibia />}
        {view === 'finance' && (
          <Finance
            mode={mode}
            country={countryName(iso)}
            title={itemLabel(active)}
            example={example}
            zambia={iso === 'ZMB'}
            values={snapshot.values}
            limits={snapshot.limits}
            update={(v) => setDrafts({ ...drafts, [mode + id]: v })}
            updateLimits={(v) => setCriteria({ ...criteria, [mode]: v })}
            saved={JSON.stringify(saved) === JSON.stringify(snapshot)}
            save={() => keep(active, snapshot)}
            back={() => explorer.open(active)}
          />
        )}
        {view === 'watch' && (
          <section className="bi-paper">
            <div className="bi-strip">
              <h2>Список наблюдения</h2>
              <label className="bi-check">
                <input
                  type="checkbox"
                  checked={onlyFit}
                  onChange={(e) => setOnlyFit(e.target.checked)}
                />
                В пределах моих условий
              </label>
            </div>
            <p className="bi-small">
              {licensed || limited
                ? 'При закрытии или обновлении страницы список очистится.'
                : 'Список и введённые суммы сохраняются только в этом браузере для выбранной страны.'}{' '}
              Для каждой позиции сохраняется последний расчёт. При открытии страницы записи сравниваются
              с опубликованным выпуском. Внешней рассылки нет.
            </p>
            {!watch.length && (
              <button type="button" className="btn" onClick={() => navigate('markets')}>
                Выбрать первую нишу
              </button>
            )}
            {watch.some((w) => w.scenario) && (
              <div>
                <label className="bi-check">
                  <input
                    type="checkbox"
                    checked={common}
                    onChange={(e) => setCommon(e.target.checked)}
                  />
                  Сравнить {invest ? 'инвестиции' : 'поставки'} по общим условиям
                </label>
                {common && (
                  <>
                    <p className="bi-small">
                      Показаны только расчёты выбранной роли, от большей маржи к меньшей. Эти условия
                      действуют и в калькуляторе. Сохранённые расчёты останутся прежними до повторного
                      сохранения.
                    </p>
                    <Inputs
                      fields={targets(mode)}
                      values={criteria[mode]}
                      onChange={(v) => setCriteria({ ...criteria, [mode]: v })}
                    />
                    {!readFields(targets(mode), criteria[mode]) && (
                      <p role="alert">
                        Укажите капитал, маржу от 0 до 99,99% и целый положительный срок.
                      </p>
                    )}
                  </>
                )}
              </div>
            )}
            {!compared.length && watch.length > 0 && (
              <p>
                Пока нет сохранённых расчётов, которые соответствуют условиям. Измените фильтр или роль.
              </p>
            )}
            {compared.map(({ w, s, calc }) => {
              const item = index.get(w.id)
              const alert = watchAlert(
                common && s ? { ...w, scenario: { ...s, limits: criteria[mode] } } : w,
                item,
              )
              return (
                <article className="bi-watch" key={w.id}>
                  <div>
                    <small>Выпуск от {dateRu(w.updated)}</small>
                    <h3>{w.name}</h3>
                    {alert && <span className="bi-label">{alert}</span>}
                    {calc && (
                      <p>
                        {calc.kind === 'trade'
                          ? 'Поставка · прибыль ' +
                            dollars(calc.result.profit, 2) +
                            ' за ' +
                            calc.inputs.days +
                            ' дн.'
                          : 'Актив · поток ' +
                            dollars(calc.result.net, 2) +
                            '/мес. · ' +
                            (calc.result.months === null
                              ? 'не окупается'
                              : 'окупаемость ' +
                                calc.result.months.toLocaleString('ru-RU', {
                                  maximumFractionDigits: 1,
                                }) +
                                ' мес.')}{' '}
                        · маржа {pct(calc.result.margin, false)} · капитал {dollars(calc.result.capital)}{' '}
                        / {dollars(calc.goal.budget)}
                      </p>
                    )}
                  </div>
                  <div className="bi-buttons">
                    {item && (
                      <button type="button" className="btn" onClick={() => explorer.open(item)}>
                        Источник и данные
                      </button>
                    )}
                    {item && s && calc && (
                      <button
                        type="button"
                        className="btn"
                        onClick={() => {
                          setMode(s.mode)
                          if (!common) setCriteria({ ...criteria, [s.mode]: s.limits })
                          setDrafts({ ...drafts, [s.mode + w.id]: s.values })
                          navigate('finance', item)
                        }}
                      >
                        К расчёту
                      </button>
                    )}
                    {item && w.before !== fingerprint(item) && (
                      <button type="button" className="btn" onClick={() => keep(item, s)}>
                        Отметить обновление
                      </button>
                    )}
                    <button
                      type="button"
                      className="bi-quiet"
                      onClick={() => {
                        updateWatch(watch.filter((o) => o.id !== w.id))
                        setOnlyFit(false)
                        setCommon(false)
                      }}
                    >
                      Убрать
                    </button>
                  </div>
                </article>
              )
            })}
          </section>
        )}
        {view === 'research' && (
          <section className="bi-paper">
            <h2>Что учитывать при оценке Замбии</h2>
            <p>
              Выводы из двух обзоров 2026 года. Вопросы для проверки и допущения расчёта сформулировала
              редакция. Данные обзоров не подставляются в качестве ставок или прогнозов доходности.
            </p>
            <h3>Инвестиционная политика Замбии · ОЭСР</h3>
            <Evidence entry="credit" expanded />
            <Evidence entry="water" expanded />
            <Evidence entry="freight" expanded />
            <h3>Динамика развития Африки · Комиссия Африканского союза и ОЭСР</h3>
            <Evidence entry="region" expanded />
            <Evidence entry="roads" expanded />
            <div className="bi-links">
              <a target="_blank" rel="noreferrer" href="https://doi.org/10.1787/e8df6755-en">
                OECD Investment Policy Reviews: Zambia 2026 ↗
              </a>
              <a target="_blank" rel="noreferrer" href="https://doi.org/10.1787/92938db2-en">
                Africa’s Development Dynamics 2026 ↗
              </a>
            </div>
          </section>
        )}
        <footer className="bi-strip bi-noprint">
          <p>Идеи для проверки спроса. Оценки зависят от ваших цен и договоров.</p>
          <AnalyticsRequest
            label="Обсудить корпоративный доступ"
            prefillCountry={countryName(iso)}
            prefillNeed="Интересует корпоративное использование аналитики по странам Африки. Прошу уточнить покрытие, условия лицензии и стоимость."
          />
        </footer>
      </div>
    </>
  )
}

export default function BusinessPage() {
  const requested = (new URLSearchParams(location.search).get('country') || 'ZMB').toUpperCase()
  const iso = africa.some((c) => c.iso3 === requested) ? requested : 'ZMB'
  const { session } = useAccess()
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      return localStorage.getItem('arm-theme') === 'dark' ? 'dark' : 'light'
    } catch {
      return 'light'
    }
  })
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.title = countryName(iso) + ' · Бизнес-возможности | Атлас Африки'
    try {
      localStorage.setItem('arm-theme', theme)
    } catch {
      return
    }
  }, [theme, iso])
  return (
    <>
      <AtlasHeader business iso={iso} theme={theme} onTheme={setTheme} />
      <main>
        <VisitBeacon countryIso={iso} />
        {isFree(iso) ? (
          <Workspace pack={free[iso]} licensed={false} />
        ) : (
          <LicensedEdition iso={iso} key={session?.expiresAt ?? 'guest'}>
            {(pack) => <Workspace pack={pack} licensed />}
          </LicensedEdition>
        )}
      </main>
    </>
  )
}

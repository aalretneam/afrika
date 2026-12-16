import { useEffect, useState, type FormEvent } from 'react'
import { AnalyticsRequest } from '../components/AnalyticsRequest'
import { ThemeToggle } from '../components/ThemeToggle'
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
import { dateRu, dollars, fingerprint, pct, starting, validPack, type Mode, type Pack } from './model'
import { evaluate, initialValues, stringifyFields, targets, readFields, type Values } from './scenarios'
import { Markets, Projects } from './Explorer'
import { Finance, Inputs } from './Finance'
import { Evidence } from './Evidence'
import './business.css'

const views = {
  markets: 'Товарные ниши',
  projects: 'Проекты',
  finance: 'Расчёт',
  watch: 'Наблюдение',
  research: 'Обзоры ОЭСР',
}
type View = keyof typeof views
type Session = { pack: Pack; expiresAt: string }
function Gate({ iso, onAccess }: { iso: string; onAccess: (s: Session) => void }) {
  const [notice, setNotice] = useState('')
  const [loading, setLoading] = useState(false)
  const name = countryName(iso)
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (loading || !window.isSecureContext) return
    const form = event.currentTarget
    const key = String(new FormData(form).get('access') ?? '').trim()
    if (!key) {
      setNotice('Введите ключ доступа.')
      return
    }
    setLoading(true)
    setNotice('')
    form.reset()
    try {
      const resp = await fetch('/api/business-access', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ country: iso, key }),
        cache: 'no-store',
        signal: AbortSignal.timeout(12000),
      })
      if (!resp.ok) {
        setNotice(
          resp.status === 429
            ? 'Слишком много попыток. Повторите через минуту.'
            : resp.status === 403 || resp.status === 400
              ? 'Не удалось открыть страну. Проверьте ключ, страну и срок действия.'
              : 'Сервис временно недоступен. Попробуйте позже.',
        )
        return
      }
      const result = await resp.json()
      if (
        result.ok !== true ||
        !validPack(result.pack, iso) ||
        !(Date.parse(result.expiresAt) > Date.now())
      ) {
        setNotice('Сервер не подтвердил доступ к этому выпуску.')
        return
      }
      onAccess({ pack: result.pack, expiresAt: result.expiresAt })
    } catch {
      setNotice('Нет ответа сервера. Проверьте подключение и повторите попытку.')
    } finally {
      setLoading(false)
    }
  }
  return (
    <div className="bi-layout">
      <article className="bi-paper">
        <div className="bi-overline">По заявке · {iso}</div>
        <h2>Бизнес-аналитика · {name}</h2>
        <p>
          Укажите интересующие товары, отрасль и инвестиционную задачу. Команда подтвердит доступность
          материалов, цену и срок подготовки. Условия оплаты согласуются отдельно.
        </p>
        <AnalyticsRequest
          label="Запросить доступ"
          prefillCountry={name}
          prefillNeed={
            'Интересует доступ к разделу «Бизнес-возможности» по стране ' +
            name +
            '. Прошу сообщить доступное покрытие, стоимость и срок лицензии.'
          }
        />
        <h3>Открытые примеры</h3>
        {Object.values(free).map((p) => (
          <a key={p.country} className="bi-linked" href={'/business?country=' + p.country}>
            <b>{countryName(p.country)}</b>{' '}
            <span>
              Товары {p.markets.length} · Проекты {p.projects.length} ↗
            </span>
          </a>
        ))}
      </article>
      <section className="bi-paper">
        <h2>Уже есть ключ?</h2>
        {window.isSecureContext ? (
          <form className="bi-access" onSubmit={submit}>
            <label>
              Ключ для страны «{name}»
              <input name="access" type="password" autoComplete="off" maxLength={120} required />
            </label>
            <button type="submit" className="btn bi-primary" disabled={loading}>
              {loading ? 'Проверяем…' : 'Открыть доступ'}
            </button>
            {notice && <p role="alert">{notice}</p>}
          </form>
        ) : (
          <p role="alert">Для ввода ключа откройте сайт через HTTPS.</p>
        )}
        <p className="bi-small">
          Ключ проверяет сервер. При перезагрузке страницы его нужно ввести снова. Общедоступные
          материалы атласа остаются открыты.
        </p>
        <a className="bi-linked" href={'/?country=' + iso + '&tab=trade'}>
          Открыть карточку страны ↗
        </a>
      </section>
    </div>
  )
}

function Workspace({ pack, licensed }: { pack: Pack; licensed: boolean }) {
  const iso = pack.country
  const params = new URLSearchParams(location.search)
  const req = params.get('view') ?? ''
  const [view, setView] = useState<View>(() =>
    Object.hasOwn(views, req) && (req !== 'research' || iso === 'ZMB') ? (req as View) : 'markets',
  )
  const [mode, setMode] = useState<Mode>(params.get('mode') === 'invest' ? 'invest' : 'trade')
  const items: Item[] = [...pack.markets, ...pack.projects]
  const [focus, setFocus] = useState(params.get('item') ?? '')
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
    if (view !== v) window.scrollTo(0, 0)
    setView(v)
  }
  useEffect(() => {
    const q = new URLSearchParams({ country: iso, view, mode })
    if (focus) q.set('item', focus)
    window.history.replaceState(null, '', '/business?' + q.toString())
  }, [iso, view, mode, focus])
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
      <div className="bi-strip bi-noprint">
        <div>
          <div className="bi-overline">
            {licensed ? 'По лицензии' : iso === 'ZMB' ? 'Открытый пилот' : 'Открытый пример'} ·{' '}
            {dateRu(pack.asOf)}
          </div>
          <h1>{countryName(iso)}</h1>
          <p>
            Товарных позиций {pack.markets.length} · Проектов {pack.projects.length} · USD
          </p>
        </div>
        <div className="bi-switch" role="group" aria-label="Роль">
          <button type="button" onClick={() => setMode('trade')} aria-pressed={!invest}>
            Поставщик
          </button>
          <button type="button" onClick={() => setMode('invest')} aria-pressed={invest}>
            Инвестор
          </button>
        </div>
      </div>
      <nav className="bi-tabs bi-noprint" aria-label="Разделы возможностей">
        {(Object.keys(views) as View[])
          .filter((v) => v !== 'research' || iso === 'ZMB')
          .map((v) => (
            <button
              type="button"
              key={v}
              aria-current={view === v ? 'page' : undefined}
              onClick={() => navigate(v, v === 'finance' ? active : undefined)}
            >
              {v === 'finance' ? (invest ? 'Окупаемость' : 'Расчёт сделки') : views[v]}
              {v === 'watch' ? ' · ' + watch.length : ''}
              {v === 'watch' && alerts.length > 0 && (
                <b aria-label={'Сигналов ' + alerts.length}>{alerts.length}</b>
              )}
            </button>
          ))}
      </nav>
      {limited && (
        <p role="status">Браузер заблокировал сохранение. Данные останутся только на этой странице.</p>
      )}
      {view === 'markets' && <Markets {...explorer} />}
      {view === 'projects' && <Projects {...explorer} />}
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
              <input type="checkbox" checked={onlyFit} onChange={(e) => setOnlyFit(e.target.checked)} />В
              пределах моих условий
            </label>
          </div>
          <p className="bi-small">
            {licensed || limited
              ? 'Список доступен только в текущем сеансе.'
              : 'Список и введённые суммы сохраняются только в этом браузере для выбранной страны.'}{' '}
            Для каждой позиции сохраняется последний расчёт. При открытии страницы записи сравниваются с
            опубликованным выпуском. Внешней рассылки нет.
          </p>
          {!watch.length && (
            <button type="button" className="btn" onClick={() => navigate('markets')}>
              Выбрать первую нишу
            </button>
          )}
          {watch.some((w) => w.scenario) && (
            <div>
              <label className="bi-check">
                <input type="checkbox" checked={common} onChange={(e) => setCommon(e.target.checked)} />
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
                    <p role="alert">Укажите капитал, маржу от 0 до 99,99% и целый положительный срок.</p>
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
                              calc.result.months.toLocaleString('ru-RU', { maximumFractionDigits: 1 }) +
                              ' мес.')}{' '}
                      · маржа {pct(calc.result.margin, false)} · капитал {dollars(calc.result.capital)} /{' '}
                      {dollars(calc.goal.budget)}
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
    </>
  )
}

export default function BusinessPage() {
  const requested = (new URLSearchParams(location.search).get('country') || 'ZMB').toUpperCase()
  const iso = africa.some((c) => c.iso3 === requested) ? requested : 'ZMB'
  const [session, setSession] = useState<Session | null>(null)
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
  useEffect(() => {
    if (!session) return
    function onReturn() {
      if (Date.parse(session!.expiresAt) <= Date.now()) setSession(null)
    }
    const timer = window.setInterval(onReturn, 15000)
    window.addEventListener('pageshow', onReturn)
    document.addEventListener('visibilitychange', onReturn)
    return () => {
      clearInterval(timer)
      window.removeEventListener('pageshow', onReturn)
      document.removeEventListener('visibilitychange', onReturn)
    }
  }, [session])
  const pack = isFree(iso) ? free[iso] : session?.pack
  return (
    <main className="bi-page">
      <VisitBeacon countryIso={iso} />
      <header className="bi-top bi-noprint">
        <div className="bi-brand">
          <a href={iso === 'ZMB' ? '/zambia' : '/?country=' + iso + '&tab=trade'}>← Атлас Африки</a>
          <strong>Бизнес-возможности</strong>
        </div>
        <div className="bi-buttons">
          <select
            aria-label="Выбрать страну"
            value={iso}
            onChange={(e) => location.assign('/business?country=' + e.target.value)}
          >
            <optgroup label="Бесплатно">
              {Object.keys(free).map((k) => (
                <option value={k} key={k}>
                  {countryName(k)}
                </option>
              ))}
            </optgroup>
            <optgroup label="По заявке">
              {africa
                .filter((c) => !isFree(c.iso3))
                .map((c) => (
                  <option key={c.iso3} value={c.iso3}>
                    {c.nameRu}
                  </option>
                ))}
            </optgroup>
          </select>
          <ThemeToggle theme={theme} onChange={setTheme} />
        </div>
      </header>
      {session && (
        <p className="bi-small bi-noprint">
          Лицензия до {new Date(session.expiresAt).toLocaleString('ru-RU')}{' '}
          <button type="button" className="bi-quiet" onClick={() => setSession(null)}>
            Закрыть доступ
          </button>
        </p>
      )}
      {pack ? <Workspace pack={pack} licensed={!!session} /> : <Gate iso={iso} onAccess={setSession} />}
    </main>
  )
}

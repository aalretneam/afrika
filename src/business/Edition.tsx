import { useEffect, useState, type ReactNode } from 'react'
import {
  ArrowUpRight,
  BadgeCheck,
  CalendarDays,
  ChevronDown,
  Globe2,
  LockKeyhole,
  LogIn,
} from 'lucide-react'
import { AnalyticsRequest } from '../components/AnalyticsRequest'
import { AtlasPlate } from '../components/AtlasPlate'
import { businessAPI, countryPath, offline, RequestFailure, useAccess } from '../account/Access'
import { africa, countryName, free, isFree } from './catalog'
import { dateRu, validPack, type Pack } from './model'

export function CountryCover({ iso, pack }: { iso: string; pack?: Pack }) {
  const { session } = useAccess()
  const mine = session?.countries ?? []
  const countries = africa.filter((c) => !isFree(c.iso3) && !mine.includes(c.iso3))
  return (
    <section className="edition-cover bi-noprint">
      <div className="atlas-bound">
        <AtlasPlate iso={iso} />
        <div className="edition-meta">
          <div className="atlas-kicker">
            Бизнес-аналитика <span>/</span> {iso}
          </div>
          <div className="edition-title">
            <h1>{countryName(iso)}</h1>
            <div className="edition-picker">
              <ChevronDown size={20} />
              <select
                aria-label="Выбрать страну"
                title="Выбрать страну"
                value={iso}
                onChange={(e) => location.assign(countryPath(e.target.value))}
              >
                {!!mine.length && (
                  <optgroup label="Моя подписка">
                    {mine.map((c) => (
                      <option key={c} value={c}>
                        {countryName(c)}
                      </option>
                    ))}
                  </optgroup>
                )}
                <optgroup label="Открытый доступ">
                  {Object.keys(free).map((c) => (
                    <option value={c} key={c}>
                      {countryName(c)}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="По заявке">
                  {countries.map((c) => (
                    <option value={c.iso3} key={c.iso3}>
                      {c.nameRu}
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>
          </div>
          <div className="edition-caption">
            {pack ? (
              <>
                <span>
                  <CalendarDays size={15} />
                  Выпуск от {dateRu(pack.asOf)}
                </span>
                <i />
                {isFree(iso) ? (
                  <span>
                    <Globe2 size={15} />
                    Открытый доступ
                  </span>
                ) : (
                  <span>
                    <BadgeCheck size={16} />
                    По подписке
                  </span>
                )}
                <i />
                <span>USD</span>
              </>
            ) : (
              <span>
                <LockKeyhole size={15} />
                Доступ по подписке
              </span>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}

export function LicensedEdition({ iso, children }: { iso: string; children: (p: Pack) => ReactNode }) {
  const { session, checking, unavailable, showAccount, refresh } = useAccess()
  const [release, setRelease] = useState<Pack | null>(null)
  const [error, setError] = useState(false)
  const [retry, request] = useState(0)
  const entitled = !!session?.countries.includes(iso)
  useEffect(() => {
    if (!entitled) return
    let active = true
    setError(false)
    businessAPI('pack?country=' + encodeURIComponent(iso))
      .then((data) => {
        if (!active) return
        if (
          data?.ok !== true ||
          !validPack(data.pack, iso) ||
          !(Date.parse(data.expiresAt) > Date.now())
        )
          throw new Error()
        setRelease(data.pack)
      })
      .catch((e) => {
        if (!active) return
        if (e instanceof RequestFailure && (e.code === 401 || e.code === 403)) void refresh()
        setError(true)
      })
    return () => {
      active = false
    }
  }, [entitled, iso, refresh, retry])
  if (entitled && release) return children(release)
  return (
    <>
      <CountryCover iso={iso} />
      <div className="bi-page bi-gate">
        {checking || (entitled && !error) ? (
          <p role="status">Проверяем доступ к выпуску…</p>
        ) : error ? (
          <section className="bi-paper">
            <h2>Загрузка выпуска прервана</h2>
            <p>Проверьте соединение и повторите попытку. Открытые страны доступны без входа.</p>
            <button
              className="atlas-primary"
              type="button"
              onClick={() => {
                void refresh()
                request(retry + 1)
              }}
            >
              Повторить
            </button>
          </section>
        ) : (
          <section className="bi-paper">
            <div className="atlas-kicker">
              <LockKeyhole size={16} />
              Платный выпуск
            </div>
            {unavailable && (
              <p role="status">
                Не удалось проверить текущий сеанс.{' '}
                <button className="atlas-link" type="button" onClick={() => void refresh()}>
                  Повторить проверку
                </button>
              </p>
            )}
            <h2>{session ? 'Страна вне вашей подписки' : 'Аналитика по стране'}</h2>
            <p>
              Проверьте объём импорта и конкуренцию, найдите проекты и оцените экономику поставки или
              инвестиции. Состав выпуска и срок подготовки подтверждаем по заявке.
            </p>
            {offline ? (
              <p>Для входа нужен сервер проекта.</p>
            ) : (
              <div className="bi-buttons">
                <button type="button" className="atlas-primary" onClick={showAccount}>
                  <LogIn size={17} />
                  {session ? 'Мои страны' : 'Войти в кабинет'}
                </button>
                <AnalyticsRequest
                  label="Запросить доступ"
                  prefillCountry={countryName(iso)}
                  prefillNeed={
                    'Интересует выпуск по стране «' +
                    countryName(iso) +
                    '». Прошу сообщить доступные материалы, цену и срок лицензии.'
                  }
                />
              </div>
            )}
            {!offline && (
              <a href={'/?country=' + iso + '&tab=trade'} className="bi-linked">
                Открыть общедоступную карточку страны <ArrowUpRight size={16} />
              </a>
            )}
          </section>
        )}
        <section className="bi-paper">
          <h2>Открытые выпуски</h2>
          {Object.values(free).map((p) => (
            <a key={p.country} className="bi-linked" href={countryPath(p.country)}>
              <strong>{countryName(p.country)}</strong>
              <span>
                Товары {p.markets.length} · Проекты {p.projects.length} ↗
              </span>
            </a>
          ))}
        </section>
      </div>
    </>
  )
}

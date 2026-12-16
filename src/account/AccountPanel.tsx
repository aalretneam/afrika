import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  ArrowRight,
  BadgeCheck,
  Eye,
  EyeOff,
  KeyRound,
  LockKeyhole,
  LogOut,
  Mail,
  X,
} from 'lucide-react'
import { AnalyticsRequest } from '../components/AnalyticsRequest'
import { AtlasPlate } from '../components/AtlasPlate'
import { canLogin, countryLabel, countryPath, offline, RequestFailure, useAccess } from './Access'

const displayTime = (iso: string) =>
  new Date(iso).toLocaleString('ru-RU', { dateStyle: 'long', timeStyle: 'short' })

export function AccountPanel({ iso }: { iso: string }) {
  const { session, checking, close, login, logout } = useAccess()
  const dialog = useRef<HTMLDialogElement>(null)
  const [keyMode, setKeyMode] = useState(false)
  const [visible, reveal] = useState(false)
  const [busy, setBusy] = useState(false)
  const [help, setHelp] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    const el = dialog.current!
    const prev = document.activeElement
    el.showModal()
    return () => {
      el.close()
      if (prev instanceof HTMLElement) prev.focus({ preventScroll: true })
    }
  }, [])
  function switchTo(value: boolean) {
    setError('')
    setKeyMode(value)
    reveal(false)
    setHelp(false)
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || !canLogin) return
    const form = event.currentTarget
    const values = new FormData(form)
    setBusy(true)
    setError('')
    try {
      const profile = await login(
        keyMode
          ? { key: String(values.get('key')).trim() }
          : { email: String(values.get('email')).trim(), password: String(values.get('password')) },
      )
      form.reset()
      close()
      const country = profile.countries.includes(iso) ? iso : profile.countries[0]
      if (!/^\/business\/?$/.test(location.pathname) || iso !== country)
        location.assign(countryPath(country))
    } catch (e) {
      const code = e instanceof RequestFailure ? e.code : 0
      const field = form.elements.namedItem(keyMode ? 'key' : 'password')
      if (field instanceof HTMLInputElement) {
        field.value = ''
        field.focus()
      }
      setError(
        code === 429
          ? 'Слишком много попыток. Повторите вход через минуту.'
          : [400, 401, 403].includes(code)
            ? keyMode
              ? 'Проверьте ключ и срок доступа.'
              : 'Проверьте почту, пароль и срок доступа.'
            : 'Сервер входа недоступен. Проверьте подключение и повторите попытку.',
      )
    } finally {
      setBusy(false)
    }
  }
  async function leave() {
    setBusy(true)
    setError('')
    try {
      await logout()
      close()
    } catch {
      setError('Сервер не подтвердил выход. Повторите попытку.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <dialog
      ref={dialog}
      className="account-dialog no-print"
      aria-labelledby="account-title"
      onCancel={(e) => {
        if (e.target !== e.currentTarget) return
        e.preventDefault()
        if (!busy) close()
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') e.stopPropagation()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) close()
      }}
    >
      <div className="account-grid">
        <aside className="account-plate">
          <div className="wordmark">
            <img src="/atlas.svg" alt="" width="40" height="40" />
            Атлас Африки
          </div>
          <AtlasPlate />
          <p>
            Страновая аналитика
            <br />
            для бизнеса и инвестиций
          </p>
        </aside>
        <section className="account-main">
          <button
            className="atlas-icon account-close"
            type="button"
            aria-label="Закрыть окно"
            disabled={busy}
            onClick={close}
          >
            <X size={21} />
          </button>
          <div className="atlas-kicker">
            <LockKeyhole size={14} />
            {session ? 'Подписка' : 'Доступ по лицензии'}
          </div>
          <h2 id="account-title">
            {session ? 'Личный кабинет' : help ? 'Помощь со входом' : 'Вход в кабинет'}
          </h2>
          {checking ? (
            <p role="status">Проверяем доступ…</p>
          ) : session ? (
            <>
              <p className="account-identity">{session.email ?? 'Вход по ключу'}</p>
              <div className="account-license">
                <BadgeCheck size={19} />
                Доступ до {displayTime(session.licenseUntil)}
              </div>
              <h3>Мои страны</h3>
              <div className="account-links">
                {session.countries.map((c) => (
                  <a
                    href={countryPath(c)}
                    key={c}
                    onClick={(e) => {
                      if (iso === c && location.pathname.startsWith('/business')) {
                        e.preventDefault()
                        close()
                      }
                    }}
                  >
                    {countryLabel(c)} <ArrowRight size={17} />
                  </a>
                ))}
              </div>
              <p>
                Сеанс завершится {displayTime(session.expiresAt)} по времени устройства. После этого
                войдите снова.
              </p>
              <button type="button" className="atlas-secondary" onClick={leave} disabled={busy}>
                <LogOut size={17} />
                Выйти
              </button>
            </>
          ) : !canLogin ? (
            <p>
              {offline
                ? 'В скачанном образце доступны только открытые выпуски. Для входа нужен сервер проекта.'
                : 'Откройте сайт через HTTPS для безопасного входа.'}
            </p>
          ) : help ? (
            <>
              <p>
                Доступ выдаётся после согласования стран и срока лицензии. Укажите адрес, на который
                оформлена подписка. Пароль и ключ передавать не нужно.
              </p>
              <AnalyticsRequest
                label="Запросить помощь"
                prefillCountry={countryLabel(iso)}
                prefillNeed="Прошу помочь восстановить доступ к личному кабинету."
              />
              <button className="atlas-link" type="button" onClick={() => switchTo(false)}>
                Вернуться ко входу
              </button>
            </>
          ) : (
            <>
              <div className="account-tabs" role="group" aria-label="Способ входа">
                <button
                  type="button"
                  aria-pressed={!keyMode}
                  disabled={busy}
                  onClick={() => switchTo(false)}
                >
                  <Mail size={16} />
                  Почта и пароль
                </button>
                <button
                  type="button"
                  aria-pressed={keyMode}
                  disabled={busy}
                  onClick={() => switchTo(true)}
                >
                  <KeyRound size={16} />
                  Ключ
                </button>
              </div>
              <form onSubmit={submit} key={String(keyMode)} aria-busy={busy}>
                {!keyMode && (
                  <label>
                    Электронная почта
                    <input
                      type="email"
                      name="email"
                      placeholder="name@company.com"
                      autoComplete="username"
                      required
                      maxLength={254}
                      autoCapitalize="none"
                      spellCheck={false}
                    />
                  </label>
                )}
                <label>
                  {keyMode ? 'Ключ доступа' : 'Пароль'}
                  <span className="account-secret">
                    <input
                      type={visible ? 'text' : 'password'}
                      name={keyMode ? 'key' : 'password'}
                      required
                      maxLength={keyMode ? 120 : 256}
                      spellCheck={false}
                      autoCapitalize="none"
                      autoComplete={keyMode ? 'off' : 'current-password'}
                      placeholder={keyMode ? 'Вставьте выданный ключ' : 'Введите пароль'}
                    />
                    <button
                      type="button"
                      className="atlas-icon"
                      aria-label={visible ? 'Скрыть значение' : 'Показать значение'}
                      aria-pressed={visible}
                      onClick={() => reveal(!visible)}
                    >
                      {visible ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </span>
                </label>
                <button
                  type="button"
                  className="atlas-link"
                  disabled={busy}
                  onClick={() => {
                    setHelp(true)
                    setError('')
                  }}
                >
                  {keyMode ? 'Где найти ключ?' : 'Забыли пароль?'}
                </button>
                <button type="submit" className="atlas-primary" disabled={busy}>
                  {busy ? 'Проверяем…' : 'Войти'} <ArrowRight size={17} />
                </button>
              </form>
              <div className="account-question">
                Нет подписки?{' '}
                <AnalyticsRequest
                  label="Запросить доступ"
                  prefillCountry={countryLabel(iso)}
                  prefillNeed="Интересует стоимость лицензии на доступ к аналитике по странам."
                />
              </div>
            </>
          )}
          {error && <p role="alert">{error}</p>}
        </section>
      </div>
    </dialog>
  )
}

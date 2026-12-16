import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import {
  BRIEF_LIMITS,
  contactHintRu,
  parseReachableContacts,
  trimField,
} from '../lib/briefContact'

type Status = 'idle' | 'sending' | 'success' | 'error'

type ApiBody = {
  ok?: boolean
  error?: string
  ticket?: string
}

export function AnalyticsRequest({ prefillCountry = '', prefillNeed = '', label = 'Заявка на аналитику' }: {
  prefillCountry?: string
  prefillNeed?: string
  label?: string
} = {}) {
  const titleId = useId()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const openedAtRef = useRef(0)
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [contact, setContact] = useState('')
  const [email, setEmail] = useState('')
  const [country, setCountry] = useState('')
  const [need, setNeed] = useState('')
  const [website, setWebsite] = useState('') // honeypot
  const [ticket, setTicket] = useState('')
  const [status, setStatus] = useState<Status>('idle')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    const el = dialogRef.current
    if (!el) return
    if (open && !el.open) el.showModal()
    if (!open && el.open) el.close()
  }, [open])

  async function fetchTicket(): Promise<string | null> {
    try {
      const resp = await fetch('/api/brief-ticket', {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(10000),
      })
      const data = (await resp.json()) as ApiBody
      if (resp.ok && data.ok === true && typeof data.ticket === 'string' && data.ticket) {
        return data.ticket
      }
    } catch {
      /* handled by caller */
    }
    return null
  }

  async function openForm() {
    setName('')
    setContact('')
    setEmail('')
    setCountry(prefillCountry)
    setNeed(prefillNeed)
    setWebsite('')
    setTicket('')
    setStatus('idle')
    setNotice('')
    openedAtRef.current = Date.now()
    setOpen(true)
    const issued = await fetchTicket()
    if (issued) setTicket(issued)
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (status === 'sending' || status === 'success') return

    const payload = {
      name: trimField(name, BRIEF_LIMITS.name),
      contact: trimField(contact, BRIEF_LIMITS.contact),
      email: trimField(email, BRIEF_LIMITS.email),
      country: trimField(country, BRIEF_LIMITS.country),
      need: trimField(need, BRIEF_LIMITS.need),
      website: trimField(website, BRIEF_LIMITS.website),
      ticket: trimField(ticket, BRIEF_LIMITS.ticket),
    }
    if (!payload.name || !payload.country || !payload.need) {
      setStatus('error')
      setNotice('Заполните имя, страну и что нужно. Заявка не отправлена.')
      return
    }
    const contacts = parseReachableContacts(payload.contact, payload.email)
    if (!contacts.ok) {
      setStatus('error')
      setNotice(
        'Укажите телефон, Telegram (@username) или email - нужен хотя бы один рабочий контакт. Заявка не отправлена.',
      )
      return
    }

    let activeTicket = payload.ticket
    if (!activeTicket) {
      const issued = await fetchTicket()
      if (issued) {
        activeTicket = issued
        setTicket(issued)
        openedAtRef.current = Date.now()
      }
    }
    const waited = Date.now() - openedAtRef.current
    if (waited < 2500) {
      await new Promise((resolve) => setTimeout(resolve, 2500 - waited))
    }
    if (!activeTicket) {
      setStatus('error')
      setNotice('Не удалось подготовить отправку. Обновите страницу и попробуйте ещё раз.')
      return
    }

    setStatus('sending')
    setNotice('')
    try {
      // Path avoids the substring "analytics" — uBlock/EasyList often block those URLs
      // and fetch() then throws (UI: «Не удалось связаться с сервером»).
      const resp = await fetch('/api/brief-request', {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ ...payload, ticket: activeTicket }),
        signal: AbortSignal.timeout(30000),
      })
      let data: ApiBody = {}
      try {
        data = (await resp.json()) as ApiBody
      } catch {
        data = {}
      }
      if (resp.ok && data.ok === true) {
        setStatus('success')
        setNotice('Заявка отправлена.')
        setTicket('')
        return
      }
      setStatus('error')
      // Refresh ticket after failed attempt (single-use / expired)
      const next = await fetchTicket()
      if (next) {
        setTicket(next)
        openedAtRef.current = Date.now()
      }
      if (data.error === 'not_configured') {
        setNotice(
          'Сервер не настроен: проверьте TELEGRAM_BOT_TOKEN и TELEGRAM_CHAT_ID. Заявка не отправлена.',
        )
        return
      }
      if (data.error === 'contact' || data.error === 'invalid') {
        setNotice(
          'Проверьте контакт: телефон, Telegram или email. Заявка не отправлена.',
        )
        return
      }
      if (data.error === 'ticket') {
        setNotice('Сессия формы устарела. Закройте окно, откройте снова и отправьте ещё раз.')
        return
      }
      if (data.error === 'rate_limited') {
        setNotice('Слишком много заявок с этого адреса. Попробуйте позже.')
        return
      }
      // telegram_failed, origin, …
      setNotice('Не удалось отправить заявку. Заявка не отправлена.')
    } catch (err) {
      setStatus('error')
      // fetch throw / abort / adblock / offline — not an HTTP JSON body from the counter
      if (err && typeof err === 'object' && 'name' in err && err.name === 'TimeoutError') {
        setNotice('Сервер не ответил вовремя. Заявка не отправлена.')
        return
      }
      setNotice('Не удалось связаться с сервером. Заявка не отправлена.')
    }
  }

  return (
    <>
      <button type="button" className="btn" onClick={() => void openForm()}>
        {label}
      </button>
      {createPortal(
        <dialog
          ref={dialogRef}
          className="request-dialog no-print"
          aria-labelledby={titleId}
          onClose={() => setOpen(false)}
          onKeyDown={(event) => {
            if (event.key === 'Escape') event.stopPropagation()
          }}
          onMouseDown={(event) => {
            if (event.target === dialogRef.current) setOpen(false)
          }}
        >
          <form className="request-form" onSubmit={(event) => void onSubmit(event)} autoComplete="on">
            <div className="request-dialog__head">
              <h2 id={titleId}>{label}</h2>
              <button
                type="button"
                className="btn btn--ghost btn--small"
                onClick={() => setOpen(false)}
              >
                Закрыть
              </button>
            </div>
            <label>
              Имя
              <input
                name="name"
                autoComplete="name"
                maxLength={BRIEF_LIMITS.name}
                value={name}
                onChange={(event) => setName(event.target.value)}
                required
              />
            </label>
            <label>
              Телефон или Telegram
              <input
                name="contact"
                autoComplete="tel"
                maxLength={BRIEF_LIMITS.contact}
                value={contact}
                onChange={(event) => setContact(event.target.value)}
                placeholder="+7… или @username"
              />
              <span className="request-form__hint">{contactHintRu()}</span>
            </label>
            <label>
              Email
              <input
                name="email"
                type="email"
                autoComplete="email"
                maxLength={BRIEF_LIMITS.email}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="name@example.com"
              />
            </label>
            {/* Honeypot: leave empty. Not a secret - just traps autofill bots. */}
            <label className="request-form__hp" aria-hidden="true">
              Сайт компании
              <input
                name="website"
                tabIndex={-1}
                autoComplete="off"
                maxLength={BRIEF_LIMITS.website}
                value={website}
                onChange={(event) => setWebsite(event.target.value)}
              />
            </label>
            <label>
              Страна
              <input
                name="country"
                autoComplete="country-name"
                maxLength={BRIEF_LIMITS.country}
                value={country}
                onChange={(event) => setCountry(event.target.value)}
                required
              />
            </label>
            <label>
              Что нужно
              <textarea
                name="need"
                maxLength={BRIEF_LIMITS.need}
                rows={5}
                value={need}
                onChange={(event) => setNeed(event.target.value)}
                required
              />
            </label>
            {notice ? (
              <p
                className={status === 'success' ? 'request-form__ok' : 'request-form__error'}
                role={status === 'success' ? 'status' : 'alert'}
              >
                {notice}
              </p>
            ) : null}
            <div className="request-form__actions">
              <button
                type="submit"
                className="btn"
                disabled={status === 'sending' || status === 'success'}
              >
                {status === 'sending' ? 'Отправка...' : 'Отправить'}
              </button>
            </div>
          </form>
        </dialog>,
        document.body,
      )}
    </>
  )
}

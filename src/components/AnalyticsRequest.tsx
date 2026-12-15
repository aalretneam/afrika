import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'

type Status = 'idle' | 'sending' | 'success' | 'error'

type ApiBody = {
  ok?: boolean
  error?: string
}

const LIMITS = {
  name: 80,
  contact: 160,
  country: 80,
  need: 2000,
} as const

function trimField(value: string, max: number): string {
  return value.trim().slice(0, max)
}

export function AnalyticsRequest() {
  const titleId = useId()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [contact, setContact] = useState('')
  const [country, setCountry] = useState('')
  const [need, setNeed] = useState('')
  const [status, setStatus] = useState<Status>('idle')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    const el = dialogRef.current
    if (!el) return
    if (open && !el.open) el.showModal()
    if (!open && el.open) el.close()
  }, [open])

  function openForm() {
    setName('')
    setContact('')
    setCountry('')
    setNeed('')
    setStatus('idle')
    setNotice('')
    setOpen(true)
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (status === 'sending' || status === 'success') return

    const payload = {
      name: trimField(name, LIMITS.name),
      contact: trimField(contact, LIMITS.contact),
      country: trimField(country, LIMITS.country),
      need: trimField(need, LIMITS.need),
    }
    if (!payload.name || !payload.contact || !payload.country || !payload.need) {
      setStatus('error')
      setNotice('Заполните имя, контакт, страну и что нужно. Заявка не отправлена.')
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
        body: JSON.stringify(payload),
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
        return
      }
      setStatus('error')
      if (data.error === 'not_configured') {
        setNotice(
          'Сервер не настроен: проверьте TELEGRAM_BOT_TOKEN и TELEGRAM_CHAT_ID. Заявка не отправлена.',
        )
        return
      }
      // telegram_failed, rate_limited, invalid, …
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
      <button type="button" className="btn" onClick={openForm}>
        Заявка на аналитику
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
          <form className="request-form" onSubmit={onSubmit}>
            <div className="request-dialog__head">
              <h2 id={titleId}>Заявка на аналитику</h2>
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
                maxLength={LIMITS.name}
                value={name}
                onChange={(event) => setName(event.target.value)}
                required
              />
            </label>
            <label>
              Контакт
              <input
                name="contact"
                autoComplete="on"
                maxLength={LIMITS.contact}
                value={contact}
                onChange={(event) => setContact(event.target.value)}
                required
              />
            </label>
            <label>
              Страна
              <input
                name="country"
                autoComplete="country-name"
                maxLength={LIMITS.country}
                value={country}
                onChange={(event) => setCountry(event.target.value)}
                required
              />
            </label>
            <label>
              Что нужно
              <textarea
                name="need"
                maxLength={LIMITS.need}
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

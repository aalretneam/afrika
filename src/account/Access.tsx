import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { AFRICA_ISO } from '../data/africaIso'

export type Session = {
  email: string | null
  countries: string[]
  expiresAt: string
  licenseUntil: string
}
type Account = {
  session: Session | null
  checking: boolean
  unavailable: boolean
  showAccount: () => void
  close: () => void
  opened: boolean
  login: (details: { email: string; password: string } | { key: string }) => Promise<Session>
  logout: () => Promise<void>
  refresh: () => Promise<void>
}
const context = createContext<Account | null>(null)
export function useAccess() {
  const api = useContext(context)
  if (!api) throw new Error('AccessProvider missing')
  return api
}
export const offline = location.protocol === 'file:'
export const canLogin = window.isSecureContext && !offline
export const countryLabel = (code: string) =>
  Object.values(AFRICA_ISO).find((c) => c.iso3 === code)?.nameRu ?? code
export const countryPath = (code: string) => '/business?country=' + encodeURIComponent(code)
function checked(data: Session & { ok: boolean }): Session {
  if (
    data?.ok !== true ||
    !(data.email === null || typeof data.email === 'string') ||
    !Array.isArray(data.countries) ||
    !data.countries.length ||
    !data.countries.every((c) => typeof c === 'string' && /^[A-Z]{3}$/.test(c)) ||
    !(
      Date.parse(data.expiresAt) > Date.now() &&
      Date.parse(data.licenseUntil) >= Date.parse(data.expiresAt)
    )
  )
    throw new Error('Invalid response')
  return {
    email: data.email,
    countries: data.countries,
    expiresAt: data.expiresAt,
    licenseUntil: data.licenseUntil,
  }
}

export class RequestFailure extends Error {
  code: number
  constructor(code: number) {
    super(String(code))
    this.code = code
  }
}
export async function businessAPI(path: string, body?: object) {
  if (!canLogin) throw new RequestFailure(0)
  const response = await fetch('/api/business/' + path, {
    credentials: 'same-origin',
    cache: 'no-store',
    redirect: 'error',
    method: body ? 'POST' : 'GET',
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(12000),
  })
  if (!response.ok) throw new RequestFailure(response.status)
  return response.json()
}
export function AccessProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [checking, setChecking] = useState(canLogin)
  const [unavailable, setUnavailable] = useState(false)
  const [opened, setOpen] = useState(() => new URLSearchParams(location.search).get('login') === '1')
  useEffect(() => {
    const q = new URL(location.href)
    if (!offline && q.searchParams.has('login')) {
      q.searchParams.delete('login')
      window.history.replaceState(null, '', q)
    }
  }, [])
  const sequence = useRef(0)
  const writing = useRef(false)
  const channel = useRef<BroadcastChannel | null>(null)
  const refresh = useCallback(async () => {
    if (!canLogin || writing.current) return
    const id = ++sequence.current
    try {
      const data = checked(await businessAPI('session'))
      if (sequence.current !== id) return
      setSession((prev) => (JSON.stringify(prev) === JSON.stringify(data) ? prev : data))
      setUnavailable(false)
    } catch (e) {
      if (sequence.current !== id) return
      setSession(null)
      setUnavailable(!(e instanceof RequestFailure && (e.code === 401 || e.code === 403)))
    } finally {
      if (sequence.current === id) setChecking(false)
    }
  }, [])
  useEffect(() => {
    void refresh()
    if (!canLogin) return
    const onVisible = () => {
      if (!document.hidden) void refresh()
    }
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) void refresh()
    }
    window.addEventListener('pageshow', restore)
    document.addEventListener('visibilitychange', onVisible)
    if (typeof BroadcastChannel !== 'undefined') {
      const tab = new BroadcastChannel('atlas-access')
      channel.current = tab
      tab.onmessage = () => void refresh()
    }
    return () => {
      channel.current?.close()
      channel.current = null
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('pageshow', restore)
    }
  }, [refresh])
  useEffect(() => {
    if (!session) return
    const expire = window.setTimeout(
      () => {
        setSession(null)
        void refresh()
      },
      Math.max(0, Date.parse(session.expiresAt) - Date.now()),
    )
    const recheck = window.setInterval(() => {
      if (!document.hidden) void refresh()
    }, 60000)
    return () => {
      clearTimeout(expire)
      clearInterval(recheck)
    }
  }, [session, refresh])

  async function change(credentials?: Parameters<Account['login']>[0]) {
    if (writing.current) throw new RequestFailure(429)
    writing.current = true
    sequence.current++
    try {
      const result = await businessAPI(credentials ? 'login' : 'logout', credentials ?? {})
      if (result?.ok !== true) throw new RequestFailure(503)
      const current = credentials ? checked(result) : null
      setSession(current)
      setUnavailable(false)
      channel.current?.postMessage('changed')
      return current
    } finally {
      writing.current = false
      setChecking(false)
    }
  }
  return (
    <context.Provider
      value={{
        session,
        checking,
        unavailable,
        refresh,
        opened,
        showAccount: () => setOpen(true),
        close: () => setOpen(false),
        login: async (args) => (await change(args))!,
        logout: async () => {
          await change()
        },
      }}
    >
      {children}
    </context.Provider>
  )
}

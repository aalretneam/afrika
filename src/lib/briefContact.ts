/** Shared contact rules for the brief-request form (client). Mirror: deploy/counter/briefContact.mjs */

export const BRIEF_LIMITS = {
  name: 80,
  contact: 160,
  email: 160,
  country: 80,
  need: 2000,
  ticket: 120,
  website: 200,
} as const

const EMAIL_RE =
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/

const TELEGRAM_USER_RE = /^[a-zA-Z][a-zA-Z0-9_]{4,31}$/

export type ContactChannel = 'phone' | 'telegram' | 'email'

export type ParsedContacts = {
  phone: string | null
  telegram: string | null
  email: string | null
  /** True when at least one reachable channel is present. */
  ok: boolean
}

export function trimField(value: string, max: number): string {
  return value.trim().slice(0, max)
}

export function isValidEmail(raw: string): boolean {
  const text = raw.trim()
  if (!text || text.length > BRIEF_LIMITS.email) return false
  if (text.includes('..') || text.startsWith('.') || text.endsWith('.')) return false
  return EMAIL_RE.test(text)
}

export function isValidPhone(raw: string): boolean {
  const text = raw.trim()
  if (!text || text.length > BRIEF_LIMITS.contact) return false
  if (!/^[+\d\s()./-]+$/.test(text)) return false
  const digits = text.replace(/\D/g, '')
  if (digits.length < 10 || digits.length > 15) return false
  // Reject obvious garbage like all zeros / repeated single digit
  if (/^(\d)\1+$/.test(digits)) return false
  return true
}

/** Normalize telegram handle without @, or null if invalid. */
export function parseTelegram(raw: string): string | null {
  let text = raw.trim()
  if (!text || text.length > BRIEF_LIMITS.contact) return null
  text = text.replace(/^https?:\/\//i, '')
  text = text.replace(/^(?:t\.me|telegram\.me|telegram\.dog)\//i, '')
  text = text.replace(/^@+/, '')
  text = text.split(/[/?#\s]/)[0] || ''
  if (!TELEGRAM_USER_RE.test(text)) return null
  return text
}

export function classifyContact(raw: string): ContactChannel | null {
  const text = raw.trim()
  if (!text) return null
  if (isValidEmail(text)) return 'email'
  if (parseTelegram(text)) return 'telegram'
  if (isValidPhone(text)) return 'phone'
  return null
}

/**
 * Require at least one reachable channel: phone and/or telegram and/or email.
 * Dedicated `email` field is preferred; email in `contact` still counts.
 */
export function parseReachableContacts(contactRaw: string, emailRaw: string): ParsedContacts {
  const contact = contactRaw.trim()
  const emailField = emailRaw.trim()

  let phone: string | null = null
  let telegram: string | null = null
  let email: string | null = null

  if (emailField) {
    if (!isValidEmail(emailField)) {
      return { phone: null, telegram: null, email: null, ok: false }
    }
    email = emailField
  }

  if (contact) {
    const kind = classifyContact(contact)
    if (!kind) {
      return { phone: null, telegram: null, email: null, ok: false }
    }
    if (kind === 'phone') phone = contact.replace(/\s+/g, ' ').trim()
    else if (kind === 'telegram') telegram = parseTelegram(contact)
    else if (kind === 'email') {
      if (!email) email = contact.trim()
      else if (email.toLowerCase() !== contact.trim().toLowerCase()) {
        // Two different emails - keep dedicated field, ignore duplicate channel noise
      }
    }
  }

  const ok = Boolean(phone || telegram || email)
  return { phone, telegram, email, ok }
}

export function contactHintRu(): string {
  return 'Телефон, Telegram (@username) или оставьте email ниже - нужен хотя бы один способ связи.'
}

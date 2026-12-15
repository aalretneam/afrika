/**
 * Contact rules for POST /api/brief-request.
 * Keep in sync with src/lib/briefContact.ts
 */

export const BRIEF_LIMITS = {
  name: 80,
  contact: 160,
  email: 160,
  country: 80,
  need: 2000,
  ticket: 120,
  website: 200,
}

const EMAIL_RE =
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/

const TELEGRAM_USER_RE = /^[a-zA-Z][a-zA-Z0-9_]{4,31}$/

export function isValidEmail(raw) {
  const text = String(raw || '').trim()
  if (!text || text.length > BRIEF_LIMITS.email) return false
  if (text.includes('..') || text.startsWith('.') || text.endsWith('.')) return false
  return EMAIL_RE.test(text)
}

export function isValidPhone(raw) {
  const text = String(raw || '').trim()
  if (!text || text.length > BRIEF_LIMITS.contact) return false
  if (!/^[+\d\s()./-]+$/.test(text)) return false
  const digits = text.replace(/\D/g, '')
  if (digits.length < 10 || digits.length > 15) return false
  if (/^(\d)\1+$/.test(digits)) return false
  return true
}

export function parseTelegram(raw) {
  let text = String(raw || '').trim()
  if (!text || text.length > BRIEF_LIMITS.contact) return null
  text = text.replace(/^https?:\/\//i, '')
  text = text.replace(/^(?:t\.me|telegram\.me|telegram\.dog)\//i, '')
  text = text.replace(/^@+/, '')
  text = text.split(/[/?#\s]/)[0] || ''
  if (!TELEGRAM_USER_RE.test(text)) return null
  return text
}

export function classifyContact(raw) {
  const text = String(raw || '').trim()
  if (!text) return null
  if (isValidEmail(text)) return 'email'
  if (parseTelegram(text)) return 'telegram'
  if (isValidPhone(text)) return 'phone'
  return null
}

export function parseReachableContacts(contactRaw, emailRaw) {
  const contact = String(contactRaw || '').trim()
  const emailField = String(emailRaw || '').trim()

  let phone = null
  let telegram = null
  let email = null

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
    }
  }

  return { phone, telegram, email, ok: Boolean(phone || telegram || email) }
}

import { useLocale } from '../i18n/LocaleContext'
import type { Locale } from '../i18n/messages'

export function LanguageToggle() {
  const { locale, setLocale, t } = useLocale()

  return (
    <div className="lang-toggle" role="group" aria-label={t('langAria')}>
      {(['ru', 'en'] as Locale[]).map((code) => (
        <button
          key={code}
          type="button"
          className={`lang-toggle__btn${locale === code ? ' is-active' : ''}`}
          aria-pressed={locale === code}
          onClick={() => setLocale(code)}
        >
          {code.toUpperCase()}
        </button>
      ))}
    </div>
  )
}

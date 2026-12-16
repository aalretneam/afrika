import { ChartNoAxesCombined, Globe2, Moon, Sun, UserRound } from 'lucide-react'
import { useAccess, countryPath } from '../account/Access'
import { AccountPanel } from '../account/AccountPanel'
import { useLocale } from '../i18n/LocaleContext'
import { LanguageToggle } from './LanguageToggle'
type Theme = 'light' | 'dark'

export function AtlasHeader({
  theme,
  onTheme,
  iso = 'ZMB',
  business = false,
}: {
  theme: Theme
  onTheme: (value: Theme) => void
  iso?: string
  business?: boolean
}) {
  const { session, showAccount, opened } = useAccess()
  const { locale, t } = useLocale()
  const en = !business && locale === 'en'
  return (
    <>
      <header className="atlas-header no-print">
        <div className="atlas-bound">
          <a className="wordmark" href="/">
            <img src="/atlas.svg" alt="" width="38" height="38" />
            {en ? 'Africa Atlas' : 'Атлас Африки'}
          </a>
          <nav aria-label={en ? 'Main navigation' : 'Основная навигация'}>
            <a aria-current={!business ? 'page' : undefined} href="/">
              <Globe2 size={17} />
              {en ? 'Map' : 'Карта Африки'}
            </a>
            <a aria-current={business ? 'page' : undefined} href={countryPath(iso)}>
              <ChartNoAxesCombined size={18} />
              {en ? 'Markets · RU' : 'Бизнес-аналитика'}
            </a>
          </nav>
          <div className="atlas-tools">
            {!business && <LanguageToggle />}
            <button
              className="atlas-icon"
              type="button"
              onClick={() => onTheme(theme === 'light' ? 'dark' : 'light')}
              aria-label={theme === 'light' ? t('themeToDark') : t('themeToLight')}
            >
              {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
            </button>
            <button
              className="atlas-primary login-entry"
              type="button"
              onClick={showAccount}
              aria-haspopup="dialog"
            >
              <UserRound size={17} />
              {session ? (en ? 'Account' : 'Кабинет') : en ? 'Sign in' : 'Войти'}
            </button>
          </div>
        </div>
      </header>
      {opened && <AccountPanel iso={iso} />}
    </>
  )
}

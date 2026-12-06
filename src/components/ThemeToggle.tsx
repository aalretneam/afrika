import { useLocale } from '../i18n/LocaleContext'

interface Props {
  theme: 'light' | 'dark'
  onChange: (theme: 'light' | 'dark') => void
}

export function ThemeToggle({ theme, onChange }: Props) {
  const { t } = useLocale()
  const next = theme === 'light' ? 'dark' : 'light'
  return (
    <button
      type="button"
      className="theme-toggle"
      aria-label={theme === 'light' ? t('themeToDark') : t('themeToLight')}
      title={theme === 'light' ? t('themeDarkTitle') : t('themeLightTitle')}
      onClick={() => onChange(next)}
    >
      <span className="theme-toggle__icon" aria-hidden="true">
        {theme === 'light' ? '◐' : '◑'}
      </span>
      <span className="theme-toggle__label">
        {theme === 'light' ? t('themeDark') : t('themeLight')}
      </span>
    </button>
  )
}

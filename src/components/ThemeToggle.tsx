interface Props {
  theme: 'light' | 'dark'
  onChange: (theme: 'light' | 'dark') => void
}

export function ThemeToggle({ theme, onChange }: Props) {
  const next = theme === 'light' ? 'dark' : 'light'
  return (
    <button
      type="button"
      className="theme-toggle"
      aria-label={theme === 'light' ? 'Включить тёмную тему' : 'Включить светлую тему'}
      title={theme === 'light' ? 'Тёмная тема' : 'Светлая тема'}
      onClick={() => onChange(next)}
    >
      <span className="theme-toggle__icon" aria-hidden="true">
        {theme === 'light' ? '◐' : '◑'}
      </span>
      <span className="theme-toggle__label">
        {theme === 'light' ? 'Тёмная' : 'Светлая'}
      </span>
    </button>
  )
}

import { useLocale } from '../i18n/LocaleContext'
import { conflictsFor, type JournalSide } from '../lib/observations'

function sideText(side: JournalSide): string {
  if (side.label) return side.label
  if (side.value == null) return '—'
  if (side.unit === 'USD' && Math.abs(side.value) >= 1e9) {
    return `$${(side.value / 1e9).toFixed(3).replace('.', ',')} млрд`
  }
  if (side.unit === 'USD' && Math.abs(side.value) >= 1e6) {
    return `$${(side.value / 1e6).toFixed(1).replace('.', ',')} млн`
  }
  return side.unit ? `${side.value} ${side.unit}` : String(side.value)
}

/** Обе версии, если источники расходятся: прежнее, новое, основание. */
export function SourceVersions({
  territory,
  indicator,
}: {
  territory: string
  indicator?: string
}) {
  const { t } = useLocale()
  const entries = conflictsFor(territory, indicator)
  if (!entries.length) return null
  return (
    <div className="source-versions">
      <p className="muted small">
        <strong>{t('twoVersions')}</strong>
      </p>
      <ul className="source-versions__list">
        {entries.map((entry) => (
          <li key={`${entry.indicator}-${entry.period}`}>
            {entry.period}: {t('prevValue')} {sideText(entry.previous)} · {t('nextValue')}{' '}
            {sideText(entry.next)}. {t('basisLabel')}: {entry.basis}
          </li>
        ))}
      </ul>
    </div>
  )
}

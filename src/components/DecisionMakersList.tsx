import { confidenceLabel } from '../data'
import { useLocale } from '../i18n/LocaleContext'
import { lacksCheckDate } from '../lib/claims'
import type { DecisionMaker } from '../types'

interface Props {
  makers: DecisionMaker[] | undefined
  /** Если пусто / только «нет данных» — показать честный gap */
  emptyLabel?: string
  className?: string
  /** Замбия: не дописывать пометку про неустановленный факт. */
  hideUnestablished?: boolean
}

function isGap(d: DecisionMaker): boolean {
  const name = (d.name ?? '').trim()
  const role = (d.role ?? '').trim().toLowerCase()
  return (
    d.confidence === 'none' ||
    name === '—' ||
    name === '-' ||
    role.includes('нет открытых данных') ||
    role.includes('нет данных')
  )
}

/** Единый список ЛПР для панели и подробной справки. */
export function DecisionMakersList({
  makers,
  emptyLabel,
  className = 'stack-list',
  hideUnestablished = false,
}: Props) {
  const { locale, t } = useLocale()
  const list = makers ?? []
  const real = list.filter((d) => !isGap(d))
  const conf = (c: string) => confidenceLabel(c, locale)
  const gap = emptyLabel ?? t('decisionMakersNone')

  if (!real.length) {
    return <p className="muted small">{gap}</p>
  }

  return (
    <ul className={className}>
      {real.map((d, i) => (
        <li key={i}>
          <strong>{d.name}</strong> — {d.role}
          <span className="chip">
            {t('confShort')} {conf(d.confidence)}
          </span>
          {d.asOf ? <span className="muted"> · {d.asOf}</span> : null}
          {d.note ? <span className="muted"> · {d.note}</span> : null}
          {!hideUnestablished && lacksCheckDate(d) ? (
            <span className="muted"> · {t('notEstablished')}</span>
          ) : null}
          {d.sourceUrl ? (
            <>
              {' '}
              <a
                className="fact-source"
                href={d.sourceUrl}
                target="_blank"
                rel="noreferrer"
              >
                {t('source')}
              </a>
            </>
          ) : null}
        </li>
      ))}
    </ul>
  )
}

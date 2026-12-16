import { evidence, type EvidenceKey } from './research'

export function Evidence({ entry, expanded = false }: { entry: EvidenceKey; expanded?: boolean }) {
  const info = evidence[entry]
  return (
    <details className="bi-evidence" open={expanded}>
      <summary>
        {info.title} <span>ОЭСР 2026 · {info.place}</span>
      </summary>
      <p>{info.fact}</p>
      <p>
        <b>Для проверки. </b>
        {info.action}
      </p>
      <a href={info.url} target="_blank" rel="noreferrer">
        {info.source} ↗
      </a>
    </details>
  )
}

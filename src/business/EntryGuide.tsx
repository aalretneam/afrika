import {
  zmbCorridors,
  zmbEntryAsOf,
  zmbEntryLead,
  zmbEntrySources,
  zmbEntrySteps,
} from '../content/zmbEntry'
import {
  drcCorridors,
  drcEntryAsOf,
  drcEntryLead,
  drcEntrySources,
  drcEntrySteps,
} from '../content/drcEntry'
import { dateRu } from './model'

export function EntryGuide({ country = 'ZMB' }: { country?: string }) {
  const drc = country === 'COD'
  const asOf = drc ? drcEntryAsOf : zmbEntryAsOf
  const lead = drc ? drcEntryLead : zmbEntryLead
  const steps = drc ? drcEntrySteps : zmbEntrySteps
  const corridors = drc ? drcCorridors : zmbCorridors
  const sources = drc ? drcEntrySources : zmbEntrySources
  return (
    <section className="bi-paper">
      <div className="bi-strip">
        <h2>Механика ввоза</h2>
        <span className="bi-label">Срез {dateRu(asOf)}</span>
      </div>
      <p>{lead}</p>
      <div className="bi-entry-steps">
        {steps.map((step) => (
          <article key={step.title}>
            <h3>{step.title}</h3>
            <p>{step.detail}</p>
          </article>
        ))}
      </div>
      <h3>Коридоры доставки</h3>
      <p className="bi-small">
        Ставки фрахта и фактические сроки на границе в открытых источниках не зафиксированы - их
        нужно запрашивать у экспедитора.
      </p>
      <div className="bi-table-wrap">
        <table className="bi-table">
          <thead>
            <tr>
              <th>Коридор</th>
              <th>Порт</th>
              <th>Погранпереход</th>
              <th>Комментарий</th>
            </tr>
          </thead>
          <tbody>
            {corridors.map((row) => (
              <tr key={row.corridor}>
                <td>{row.corridor}</td>
                <td>{row.port}</td>
                <td>{row.border}</td>
                <td>{row.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="bi-links">
        {sources.map((s) => (
          <a key={s.url} href={s.url} target="_blank" rel="noreferrer">
            {s.label} ↗
          </a>
        ))}
      </div>
    </section>
  )
}

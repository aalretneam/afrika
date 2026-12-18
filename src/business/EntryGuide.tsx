import {
  zmbCorridors,
  zmbEntryAsOf,
  zmbEntryLead,
  zmbEntrySources,
  zmbEntrySteps,
} from '../content/zmbEntry'
import { dateRu } from './model'

export function EntryGuide() {
  return (
    <section className="bi-paper">
      <div className="bi-strip">
        <h2>Механика ввоза</h2>
        <span className="bi-label">Срез {dateRu(zmbEntryAsOf)}</span>
      </div>
      <p>{zmbEntryLead}</p>
      <div className="bi-entry-steps">
        {zmbEntrySteps.map((step) => (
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
            {zmbCorridors.map((row) => (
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
        {zmbEntrySources.map((s) => (
          <a key={s.url} href={s.url} target="_blank" rel="noreferrer">
            {s.label} ↗
          </a>
        ))}
      </div>
    </section>
  )
}

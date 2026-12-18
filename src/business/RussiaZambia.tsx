import { zmbRussiaAsOf, zmbRussiaFacts, zmbRussiaLead, zmbRussiaNotes, zmbRussiaTitle } from '../content/zmbRussia'
import { dateRu } from './model'

export function RussiaZambia() {
  return (
    <section className="bi-paper">
      <div className="bi-strip">
        <h2>{zmbRussiaTitle}</h2>
        <span className="bi-label">Срез {dateRu(zmbRussiaAsOf)}</span>
      </div>
      <p>{zmbRussiaLead}</p>
      {zmbRussiaFacts.map((fact) => (
        <article className="bi-russia-fact" key={fact.title}>
          <div className="bi-label">{fact.kind === 'fact' ? 'Факт' : 'Контекст'}</div>
          <h3>{fact.title}</h3>
          <p>{fact.text}</p>
          <a href={fact.sourceUrl} target="_blank" rel="noreferrer">
            {fact.sourceLabel} ↗
          </a>
        </article>
      ))}
      <h3>Что проверить отдельно</h3>
      <ul className="bi-notes">
        {zmbRussiaNotes.map((note) => (
          <li key={note.slice(0, 40)}>{note}</li>
        ))}
      </ul>
    </section>
  )
}

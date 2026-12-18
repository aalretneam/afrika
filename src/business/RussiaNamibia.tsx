import {
  namRussiaAsOf,
  namRussiaFacts,
  namRussiaLead,
  namRussiaNotes,
  namRussiaTitle,
} from '../content/namRussia'
import { namVpk } from '../content/namVpk'
import { dateRu } from './model'

export function RussiaNamibia() {
  return (
    <section className="bi-paper">
      <div className="bi-strip">
        <h2>{namRussiaTitle}</h2>
        <span className="bi-label">Срез {dateRu(namRussiaAsOf)}</span>
      </div>
      <p>{namRussiaLead}</p>
      {namRussiaFacts.map((fact) => (
        <article className="bi-russia-fact" key={fact.title}>
          <div className="bi-label">{fact.kind === 'fact' ? 'Факт' : 'Контекст'}</div>
          <h3>{fact.title}</h3>
          <p>{fact.text}</p>
          <a href={fact.sourceUrl} target="_blank" rel="noreferrer">
            {fact.sourceLabel} ↗
          </a>
        </article>
      ))}
      <h3>ВПК и ВТС</h3>
      <p className="bi-small">
        Контакты из открытых источников. Пустые поля означают, что прямых данных не опубликовано.
        Пробелы в отдельный список на странице не выносятся.
      </p>
      <div className="bi-orgs">
        {namVpk.map((o) => (
          <article className="bi-org" key={o.name}>
            <div className="bi-org-top">
              <b>{o.name}</b>
              <span className="bi-label">{o.reliability}</span>
            </div>
            <p>{o.role}</p>
            {o.head ? <p className="bi-small">{o.head}</p> : null}
            {o.note ? <p className="bi-small">{o.note}</p> : null}
            <div className="bi-links">
              {o.web ? (
                <a href={o.web} target="_blank" rel="noreferrer">
                  Сайт ↗
                </a>
              ) : null}
              {o.sources.map((url) => (
                <a key={url} href={url} target="_blank" rel="noreferrer">
                  Источник ↗
                </a>
              ))}
            </div>
          </article>
        ))}
      </div>
      <ul>
        {namRussiaNotes.map((note) => (
          <li key={note}>{note}</li>
        ))}
      </ul>
    </section>
  )
}

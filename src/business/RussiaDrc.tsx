import {
  drcRussiaAsOf,
  drcRussiaFacts,
  drcRussiaLead,
  drcRussiaNotes,
  drcRussiaTitle,
} from '../content/drcRussia'
import { drcVpk } from '../content/drcVpk'
import { dateRu } from './model'

export function RussiaDrc() {
  return (
    <section className="bi-paper">
      <div className="bi-strip">
        <h2>{drcRussiaTitle}</h2>
        <span className="bi-label">Срез {dateRu(drcRussiaAsOf)}</span>
      </div>
      <p>{drcRussiaLead}</p>
      {drcRussiaFacts.map((fact) => (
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
        {drcVpk.map((o) => (
          <article className="bi-org" key={o.name}>
            <div className="bi-org-top">
              <b>{o.name}</b>
              <span className="bi-label">{o.reliability}</span>
            </div>
            {o.head ? <p className="bi-small">{o.head}</p> : null}
            <p>{o.role}</p>
            {o.note ? <p className="bi-small">{o.note}</p> : null}
            <dl className="bi-breakdown">
              {o.email ? (
                <div>
                  <dt>E-mail</dt>
                  <dd>
                    <a href={'mailto:' + o.email}>{o.email}</a>
                  </dd>
                </div>
              ) : null}
              {o.phone ? (
                <div>
                  <dt>Телефон</dt>
                  <dd>{o.phone}</dd>
                </div>
              ) : null}
              {o.web ? (
                <div>
                  <dt>Сайт</dt>
                  <dd>
                    <a href={o.web} target="_blank" rel="noreferrer">
                      {o.web.replace(/^https?:\/\//, '')} ↗
                    </a>
                  </dd>
                </div>
              ) : null}
            </dl>
            {o.sources.length > 0 && (
              <div className="bi-links">
                {o.sources.map((url) => (
                  <a key={url} href={url} target="_blank" rel="noreferrer">
                    источник ↗
                  </a>
                ))}
              </div>
            )}
          </article>
        ))}
      </div>
      <h3>Что проверить отдельно</h3>
      <ul className="bi-notes">
        {drcRussiaNotes.map((note) => (
          <li key={note.slice(0, 40)}>{note}</li>
        ))}
      </ul>
    </section>
  )
}

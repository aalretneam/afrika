import { zmbPortals } from '../content/zmbPortals'

export function Tenders() {
  return (
    <section className="bi-paper">
      <div className="bi-strip">
        <h2>Тендеры и порталы</h2>
        <span className="bi-label">{zmbPortals.length}</span>
      </div>
      <p>
        Площадки госзакупок, проектов Всемирного банка / AfDB и регистрации поставщиков у горных и
        энергетических компаний. Регистрация в e-GP требует местного юрлица или партнёра с PACRA и
        ZRA TPIN.
      </p>
      <div className="bi-tenders">
        {zmbPortals.map((portal) => (
          <article className="bi-tender" key={portal.id}>
            <h3>{portal.name}</h3>
            <p>{portal.detail}</p>
            <a href={portal.url} target="_blank" rel="noreferrer">
              Открыть площадку ↗
            </a>
          </article>
        ))}
      </div>
    </section>
  )
}

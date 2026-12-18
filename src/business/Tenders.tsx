import { zmbPortals } from '../content/zmbPortals'
import { drcPortals } from '../content/drcPortals'
import { namPortals } from '../content/namPortals'

export function Tenders({ country = 'ZMB' }: { country?: string }) {
  const portals = country === 'COD' ? drcPortals : country === 'NAM' ? namPortals : zmbPortals
  return (
    <section className="bi-paper">
      <div className="bi-strip">
        <h2>Тендеры и порталы</h2>
        <span className="bi-label">{portals.length}</span>
      </div>
      <p>
        {country === 'COD'
          ? 'Площадки госзакупок, ARSP, проектов Всемирного банка и регистрации поставщиков у горных компаний. Для тендеров майнеров нужна регистрация в ARSP.'
          : country === 'NAM'
            ? 'Площадки госзакупок, таможни, портов, энергетики и регистрации инвестора. Для отдельной закупки смотрят извещение заказчика.'
            : 'Площадки госзакупок, проектов Всемирного банка / AfDB и регистрации поставщиков у горных и энергетических компаний. Регистрация в e-GP требует местного юрлица или партнёра с PACRA и ZRA TPIN.'}
      </p>
      <div className="bi-tenders">
        {portals.map((portal) => (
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

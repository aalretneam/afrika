type OrgCard = {
  id: string
  type: string
  name: string
  head: string
  web: string
  email: string
  phone: string
  addr: string
  role: string
  sources: string[]
  reliability: string
}

export function OrgsBlock({
  title,
  orgs,
  empty,
}: {
  title: string
  orgs: OrgCard[]
  empty?: string
}) {
  if (!orgs.length) {
    return empty ? (
      <p className="bi-small">
        {empty}
      </p>
    ) : null
  }
  return (
    <>
      <h3>{title}</h3>
      <p className="bi-small">
        Контакты из открытых источников. «офиц.» - сайт или документ организации; «вторич.» -
        СМИ или справочник. Пустые поля означают, что прямых данных не опубликовано.
      </p>
      <div className="bi-orgs">
        {orgs.map((o) => (
          <article className="bi-org" key={o.id}>
            <div className="bi-org-top">
              <b>{o.name}</b>
              <span className="bi-label">
                {o.type} · {o.reliability}
              </span>
            </div>
            {o.head ? <p className="bi-small">{o.head}</p> : null}
            <p>{o.role}</p>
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
              {o.addr ? (
                <div>
                  <dt>Адрес</dt>
                  <dd>{o.addr}</dd>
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
    </>
  )
}

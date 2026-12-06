import { countries } from '../data'
import {
  electricityMetric,
  exportRoleMetric,
  milexLabel,
  oilMetric,
  redFlagsShort,
  richnessScore,
} from '../lib/metrics'
import type { CountryProfile } from '../types'

interface Props {
  open: boolean
  selected: CountryProfile[]
  onToggle: (c: CountryProfile) => void
  onClear: () => void
  onClose: () => void
  onRemove: (iso3: string) => void
}

const sorted = [...countries].sort((a, b) =>
  a.nameRu.localeCompare(b.nameRu, 'ru'),
)

export function ComparePanel({
  open,
  selected,
  onToggle,
  onClear,
  onClose,
  onRemove,
}: Props) {
  if (!open) return null

  const ids = new Set(selected.map((c) => c.iso3))
  const canAdd = selected.length < 4

  return (
    <section className="compare no-print" aria-label="Сравнение стран">
      <header className="compare__head">
        <div>
          <p className="eyebrow">Сравнение · 2–4 страны</p>
          <h2>Сопоставить рынки</h2>
          <p className="muted small">
            Выберите страны списком или кликом по карте (режим сравнения).
            Максимум 4.
          </p>
        </div>
        <div className="compare__actions">
          <button type="button" className="btn btn--ghost" onClick={onClear}>
            Очистить
          </button>
          <button
            type="button"
            className="btn btn--ghost"
            onClick={onClose}
            aria-label="Закрыть сравнение"
          >
            ×
          </button>
        </div>
      </header>

      <div className="compare__pick">
        <label className="compare__label" htmlFor="compare-add">
          Добавить страну
        </label>
        <select
          id="compare-add"
          className="compare__select"
          disabled={!canAdd}
          value=""
          onChange={(e) => {
            const iso = e.target.value
            const c = countries.find((x) => x.iso3 === iso)
            if (c) onToggle(c)
            e.target.value = ''
          }}
        >
          <option value="">
            {canAdd ? 'Выбрать из 55…' : 'Лимит 4 страны'}
          </option>
          {sorted.map((c) => (
            <option key={c.iso3} value={c.iso3} disabled={ids.has(c.iso3)}>
              {c.nameRu} ({c.iso3})
            </option>
          ))}
        </select>
        <ul className="compare__chips">
          {selected.map((c) => (
            <li key={c.iso3}>
              <button
                type="button"
                className="chip-btn"
                onClick={() => onRemove(c.iso3)}
              >
                {c.nameRu} <span aria-hidden>×</span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      {selected.length < 2 ? (
        <p className="muted compare__hint">
          Выберите ещё {2 - selected.length === 2 ? 'две страны' : 'одну страну'}{' '}
          для таблицы.
        </p>
      ) : (
        <div className="compare__table-wrap">
          <table className="compare__table">
            <thead>
              <tr>
                <th scope="col">Показатель</th>
                {selected.map((c) => (
                  <th key={c.iso3} scope="col">
                    {c.nameRu}
                    <span className="muted small"> · {c.iso3}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">Milex (последний год)</th>
                {selected.map((c) => (
                  <td key={c.iso3}>{milexLabel(c)}</td>
                ))}
              </tr>
              <tr>
                <th scope="row">Добыча нефти</th>
                {selected.map((c) => (
                  <td key={c.iso3}>{oilMetric(c)}</td>
                ))}
              </tr>
              <tr>
                <th scope="row">Электрификация / электро</th>
                {selected.map((c) => (
                  <td key={c.iso3}>{electricityMetric(c)}</td>
                ))}
              </tr>
              <tr>
                <th scope="row">Роль в экспорте / топливо</th>
                {selected.map((c) => (
                  <td key={c.iso3}>{exportRoleMetric(c)}</td>
                ))}
              </tr>
              <tr>
                <th scope="row">dataRichness</th>
                {selected.map((c) => (
                  <td key={c.iso3}>
                    <strong>{richnessScore(c)}</strong>
                    <span className="muted"> · {c.dataLevel}</span>
                  </td>
                ))}
              </tr>
              <tr>
                <th scope="row">Red flags</th>
                {selected.map((c) => (
                  <td key={c.iso3}>{redFlagsShort(c)}</td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

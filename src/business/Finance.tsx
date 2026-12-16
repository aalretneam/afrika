import { AnalyticsRequest } from '../components/AnalyticsRequest'
import { Evidence } from './Evidence'
import { deal, rental, dollars, number, pct, type Mode } from './model'
import {
  demoValues,
  evaluate,
  investFields,
  targets,
  tradeFields,
  type Calculated,
  type Fields,
  type Values,
} from './scenarios'

export function Inputs({
  fields,
  values,
  onChange,
}: {
  fields: Fields
  values: Values
  onChange: (next: Values) => void
}) {
  return (
    <div className="bi-fields">
      {Object.entries(fields).map(([key, [label, min, max, integer]]) => (
        <label key={key}>
          <span>{label}</span>
          <input
            type="number"
            min={min}
            max={max}
            step={integer ? 1 : 'any'}
            inputMode={integer ? 'numeric' : 'decimal'}
            placeholder="Введите"
            value={values[key] ?? ''}
            onChange={(e) => onChange({ ...values, [key]: e.target.value })}
          />
        </label>
      ))}
    </div>
  )
}

type Rows = [string, string][]
function lines(calc: Calculated): Rows {
  if (calc.kind === 'trade') {
    const r = calc.result
    return [
      ['Таможенная стоимость', dollars(r.border, 2)],
      ['Пошлина', dollars(r.duty, 2)],
      ['Надбавка', dollars(r.extra, 2)],
      ['Акциз', dollars(calc.inputs.excise, 2)],
      ['Импортный НДС', dollars(r.vat, 2)],
      ['До вычета, с доставкой и сборами', dollars(r.cash, 2)],
      ['Финансирование', dollars(r.finance, 2)],
      ['Вычет НДС', dollars(-r.credit, 2)],
      ['Себестоимость', dollars(r.cost, 2)],
      ['Продажи', dollars(r.sales, 2)],
      ['Доходность капитала за оборот', pct(r.roi, false)],
      ['Безубыточность за единицу¹', dollars(r.breakeven, 4)],
      ['Цена для целевой маржи¹', dollars(r.required, 2)],
      ['Запас до целевой маржи', dollars(r.buffer, 2)],
    ]
  }
  const r = calc.result
  return [
    ['Выручка в месяц', dollars(r.income, 2)],
    ['Денежный поток за 12 месяцев', dollars(r.net * 12, 2)],
    ['Простая годовая доходность', pct(r.annual, false)],
    ['Окупаемость', r.months === null ? 'Не окупается' : number(r.months, 1) + ' мес.'],
    ['Загрузка для безубыточности', pct(r.breakeven, false)],
    ['Загрузка для срока окупаемости', pct(r.required, false)],
  ]
}

function Breakdown({ rows }: { rows: Rows }) {
  return (
    <dl className="bi-breakdown">
      {rows.map(([title, x]) => (
        <div key={title}>
          <dt>{title}</dt>
          <dd>{x}</dd>
        </div>
      ))}
    </dl>
  )
}
function sensitivity(calc: Calculated): Rows {
  if (calc.kind === 'trade') {
    const { inputs, goal } = calc
    return [
      ['Оплата на 30 дней позже', dollars(deal({ ...inputs, days: inputs.days + 30 }, goal).profit, 2)],
      [
        'Курс доллара ещё +10%',
        dollars(deal({ ...inputs, fx: (100 + inputs.fx) * 1.1 - 100 }, goal).profit, 2),
      ],
      ['Без вычета НДС', dollars(deal({ ...inputs, deductible: 0 }, goal).profit, 2)],
    ]
  }
  const { inputs, goal } = calc
  return [
    [
      'Загрузка ниже на 20 п. п.',
      dollars(rental({ ...inputs, utilization: Math.max(0, inputs.utilization - 20) }, goal).net, 2),
    ],
    [
      'Курс доллара ещё +10%',
      dollars(rental({ ...inputs, fx: (100 + inputs.fx) * 1.1 - 100 }, goal).net, 2),
    ],
    [
      'Эксплуатация дороже на 15%',
      dollars(rental({ ...inputs, monthly: inputs.monthly * 1.15 }, goal).net, 2),
    ],
  ]
}
function exportResult(context: string, mode: Mode, calc: Calculated) {
  const param = (fields: Fields, v: Record<string, number>) =>
    Object.entries(fields).map(([k, [name]]) => [name, String(v[k]).replace('.', ',')])
  const result = calc.result
  const raw = [
    ['Сценарный расчёт до налога на прибыль', context],
    ...param(targets(mode), calc.goal),
    ...(calc.kind === 'trade' ? param(tradeFields, calc.inputs) : param(investFields, calc.inputs)),
    ['Капитал, USD', dollars(result.capital, 2)],
    ['Маржа', pct(result.margin, false)],
    [
      calc.kind === 'trade' ? 'Прибыль за оборот' : 'Поток в месяц',
      dollars(calc.kind === 'trade' ? calc.result.profit : calc.result.net, 2),
    ],
    ...lines(calc),
    ['Чувствительность', 'Сценарии по отдельности'],
    ...sensitivity(calc),
  ]
  const quoted = (s: string) => '"' + s.replace(/^[\s]*[=+@-]/, "'$&").replaceAll('"', '""') + '"'
  const url = URL.createObjectURL(
    new Blob(['\uFEFF' + raw.map((row) => row.map(quoted).join(';')).join('\r\n')], {
      type: 'text/csv;charset=utf-8',
    }),
  )
  const a = document.createElement('a')
  a.href = url
  a.download = 'africa-' + mode + '.csv'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
type FinanceProps = {
  country: string
  zambia: boolean
  title: string
  mode: Mode
  example: boolean
  values: Values
  limits: Values
  update: (v: Values) => void
  updateLimits: (v: Values) => void
  save: () => void
  saved: boolean
  back: () => void
}

export function Finance({
  country,
  zambia,
  title,
  mode,
  example,
  values,
  limits,
  update,
  updateLimits,
  save,
  saved,
  back,
}: FinanceProps) {
  const trade = mode === 'trade'
  const calc = evaluate(mode, values, limits)
  const fields = trade ? tradeFields : investFields
  const result = calc?.result
  const context = country + ' · ' + title
  return (
    <>
      <div className="bi-strip">
        <div>
          <button className="bi-quiet" type="button" onClick={back}>
            ← К выбору ниши
          </button>
          <h2>{title}</h2>
        </div>
        <div className="bi-buttons bi-noprint">
          {(example || !trade) && (
            <button type="button" className="btn" onClick={() => update(demoValues(mode))}>
              Подставить пример
            </button>
          )}
          <button type="button" className="btn btn--ghost" onClick={() => update({})}>
            Очистить поля
          </button>
        </div>
      </div>
      <div className="bi-layout">
        <section className="bi-paper">
          <h3>Ваши условия</h3>
          <Inputs fields={targets(mode)} values={limits} onChange={updateLimits} />
          <h3>{trade ? 'Импорт и продажа партии' : 'Аренда или услуги на базе актива'}</h3>
          {trade ? (
            <p className="bi-small">
              {example
                ? 'Учебная партия из Китая. Жидкость для ручного мытья посуды, 10 000 флаконов по 500 мл, без льгот. Суммы и сроки условные.'
                : 'Уточните национальный код, страну происхождения и ставки. Пустая ставка означает отсутствие данных.'}{' '}
              Вводите суммы за всю партию. Цену продажи укажите за единицу. При отсутствии расхода
              введите 0.
            </p>
          ) : (
            <p className="bi-small">
              Модель для владельца актива на собственном капитале. Пример с условными ценами помогает
              проверить гипотезу. Сумма всего инфраструктурного проекта сюда не переносится.
            </p>
          )}
          <Inputs fields={fields} values={values} onChange={update} />
          <details open={example}>
            <summary>Формулы и допущения</summary>
            {trade ? (
              <p>
                База включает закупку, фрахт и страховку. Пошлина и надбавка считаются от одной базы. НДС
                начисляется на базу вместе с пошлиной, надбавкой и акцизом. Вычет учитывается после
                оплаты ввоза. Финансирование начисляется на все затраты до вычета по простой ставке за
                дни до оплаты, год 365 дней. Вся партия продана. Для иной налоговой базы этот расчёт
                неприменим.
              </p>
            ) : (
              <p>
                Первоначальные вложения равны сумме покупки, запуска и резерва. Из месячной выручки с
                учётом загрузки вычитаются эксплуатация и прочие выплаты. Срок равен вложениям, делённым
                на положительный поток. Загрузка выше 100% недостижима. Сезонность, дисконтирование,
                остаточная стоимость и заёмное финансирование не моделируются.
              </p>
            )}
            <p>
              Выручка фиксирована в местной валюте. При росте цены доллара её эквивалент в USD
              уменьшается. Расходы заданы в USD. При долларовых продажах оставьте изменение курса равным
              нулю.
            </p>
          </details>
          {trade && example && (
            <div className="bi-small">
              <p>
                Параметры примера на 16.12.2026 по коду 3402.50.00. Проверьте ставки и классификацию до
                оформления. В сборах примера учтены $300 за оформление, $150 за хранение и $142,90 за
                проверку соответствия. Лабораторные испытания сверх этого расчёта не оценены.
              </p>
              <div className="bi-links">
                <a
                  target="_blank"
                  rel="noreferrer"
                  href="https://www.zra.org.zm/wp-content/uploads/2026/02/National-Tariff-Book-JANUARY-2026-1.pdf#page=200"
                >
                  Пошлина 25%
                </a>
                <a
                  target="_blank"
                  rel="noreferrer"
                  href="https://www.zra.org.zm/wp-content/uploads/2026/02/National-Tariff-Book-JANUARY-2026-1.pdf#page=637"
                >
                  Надбавка 10%
                </a>
                <a target="_blank" rel="noreferrer" href="https://www.zra.org.zm/importation-of-goods/">
                  НДС 16%
                </a>
                <a
                  target="_blank"
                  rel="noreferrer"
                  href="https://www.zcsa.org.zm/index.php/list-of-compulsory-standards/"
                >
                  ZS 247
                </a>
                <a
                  target="_blank"
                  rel="noreferrer"
                  href="https://www.wto.org/english/tratop_e/tpr_e/s474_e.pdf#page=51"
                >
                  Оценка сборов
                </a>
              </div>
            </div>
          )}
          {zambia && <Evidence entry={trade ? 'credit' : 'roads'} expanded />}
        </section>
        <section className="bi-paper bi-totals">
          <div className="bi-overline">Сценарий · до налога на прибыль</div>
          {!calc || !result ? (
            <p role="status">
              Для расчёта заполните поля и проверьте диапазоны. Нужны положительные цена и объём, маржа
              ниже 100% и доля вычета или загрузки от 0 до 100%.
            </p>
          ) : (
            <>
              <div aria-live="polite">
                <h3>{trade ? 'Прибыль за оборот' : 'Денежный поток в месяц'}</h3>
                <strong className="bi-value">
                  {dollars(calc.kind === 'trade' ? calc.result.profit : calc.result.net, 2)}
                </strong>
                <div className="bi-label">
                  {result.match ? 'Все три условия выполнены' : 'Вне заданных условий'}
                </div>
                <Breakdown
                  rows={[
                    [
                      result.capital > calc.goal.budget ? 'Капитал выше лимита' : 'Нужный капитал',
                      dollars(result.capital, 2),
                    ],
                    [
                      result.margin === null || result.margin < calc.goal.margin
                        ? 'Маржа ниже цели'
                        : 'Маржа',
                      pct(result.margin, false),
                    ],
                    [
                      trade ? 'Оборот в днях' : 'Окупаемость в месяцах',
                      calc.kind === 'trade'
                        ? number(calc.inputs.days, 0)
                        : calc.result.months === null
                          ? 'Нет'
                          : number(calc.result.months, 1),
                    ],
                  ]}
                />
              </div>
              <h3>Состав расчёта</h3>
              <Breakdown rows={lines(calc).filter((x) => x[0] !== 'Окупаемость')} />
              {trade && (
                <p className="bi-small">
                  ¹ Цена в эквиваленте USD до изменения курса. Отрицательный запас означает, что целевая
                  маржа уже не достигается.
                </p>
              )}
              <h3>{trade ? 'Прибыль при изменении условий' : 'Месячный поток при изменении условий'}</h3>
              <Breakdown rows={sensitivity(calc)} />
              <p className="bi-small">
                Каждое изменение рассчитано отдельно. Итог зависит от введённых условий.
              </p>
              <div className="bi-buttons bi-noprint">
                <button type="button" className="btn bi-primary" onClick={save}>
                  {saved ? 'Сохранено в наблюдении' : 'Сохранить расчёт'}
                </button>
                <button type="button" className="btn" onClick={() => exportResult(context, mode, calc)}>
                  Скачать CSV
                </button>
                <button type="button" className="btn" onClick={() => window.print()}>
                  Печать / PDF
                </button>
              </div>
            </>
          )}
          <div className="bi-noprint">
            <AnalyticsRequest
              label="Запросить проверку"
              prefillCountry={country}
              prefillNeed={
                'Проверьте исходные условия и источники для расчёта по направлению «' +
                title +
                '». Сценарий — ' +
                (trade ? 'поставка товара.' : 'инвестиции в актив.')
              }
            />
          </div>
        </section>
      </div>
    </>
  )
}

import {
  deal,
  rental,
  sample,
  rentalExample,
  type Mode,
  type Criteria,
  type Deal,
  type Rental,
} from './model'

type Input = [label: string, minimum: number, maximum: number, integer?: boolean]
export type Fields = Record<string, Input>
export type Values = Record<string, string>
export const tradeFields: Record<keyof Deal, Input> = {
  qty: ['Единиц в партии', 1, 1e9, true],
  price: ['Продажа за единицу без НДС, $', 0.0001, 1e9],
  goods: ['Закупка всей партии, $', 0.01, 1e10],
  freight: ['Доставка до границы, $', 0, 1e10],
  insurance: ['Страхование, $', 0, 1e10],
  duty: ['Пошлина, %', 0, 1000],
  surcharge: ['Надбавка, %', 0, 1000],
  excise: ['Акциз за партию, $', 0, 1e10],
  vat: ['Импортный НДС, %', 0, 100],
  deductible: ['Доля НДС к вычету, %', 0, 100],
  delivery: ['Внутренняя доставка, $', 0, 1e10],
  fees: ['Сборы, услуги и хранение, $', 0, 1e10],
  finance: ['Ставка на всю сумму, % годовых', 0, 500],
  days: ['До получения оплаты, дней', 1, 3650, true],
  fx: ['Изменение цены доллара в местной валюте, %', -95, 1000],
}
export const investFields: Record<keyof Rental, Input> = {
  asset: ['Цена актива, $', 0.01, 1e10],
  setup: ['Монтаж и запуск, $', 0, 1e10],
  reserve: ['Оборотный резерв, $', 0, 1e10],
  rent: ['Выручка при 100% загрузке, $/мес.', 0.01, 1e10],
  utilization: ['Оплаченная загрузка, %', 0, 100],
  monthly: ['Эксплуатация и простои, $/мес.', 0, 1e10],
  debt: ['Прочие выплаты, $/мес.', 0, 1e10],
  fx: ['Изменение цены доллара в местной валюте, %', -95, 1000],
}
export function targets(mode: Mode): Fields {
  return {
    budget: ['Доступный капитал, $', 1, 1e11],
    margin: ['Мин. маржа, %', 0, 99.99],
    period: [
      mode === 'invest' ? 'Окупаемость до, мес.' : 'Оборот до, дней',
      1,
      mode === 'invest' ? 600 : 3650,
      true,
    ],
  }
}
export function readFields<T>(fields: Fields, values: Values): T | null {
  const obj: Record<string, number> = {}
  for (const [key, [, min, max, int]] of Object.entries(fields)) {
    const raw = values[key]
    if (typeof raw !== 'string' || !raw.trim()) return null
    const n = Number(raw.replace(',', '.'))
    if (!Number.isFinite(n) || n < min || n > max || (int && !Number.isInteger(n))) return null
    obj[key] = n
  }
  return obj as T
}
export function stringifyFields(values: Record<string, number>): Values {
  return Object.fromEntries(Object.entries(values).map(([k, v]) => [k, String(v)]))
}
export function initialValues(mode: Mode, example: boolean): Values {
  if (mode === 'trade' && example) return stringifyFields(sample)
  return mode === 'invest' ? { fx: '0', debt: '0' } : { fx: '0', finance: '0' }
}
export function evaluate(mode: Mode, values: Values, limits: Values) {
  const goal = readFields<Criteria>(targets(mode), limits)
  if (!goal) return null
  if (mode === 'trade') {
    const inputs = readFields<Deal>(tradeFields, values)
    return inputs ? { kind: 'trade' as const, inputs, goal, result: deal(inputs, goal) } : null
  }
  const inputs = readFields<Rental>(investFields, values)
  return inputs ? { kind: 'invest' as const, inputs, goal, result: rental(inputs, goal) } : null
}
export type Calculated = NonNullable<ReturnType<typeof evaluate>>
export function demoValues(mode: Mode) {
  return stringifyFields(mode === 'trade' ? sample : rentalExample)
}

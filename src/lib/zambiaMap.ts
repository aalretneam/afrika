import type { Feature, Geometry } from 'geojson'

/** Страница увеличенной карты. Другие страны этот путь не используют. */
export const ZAMBIA_MAP_PATH = '/zambia'

export function isZambiaMapPath(pathname: string): boolean {
  return pathname === ZAMBIA_MAP_PATH || pathname === `${ZAMBIA_MAP_PATH}/`
}

export type ZambiaLayerId =
  | 'relief'
  | 'corridors'
  | 'reserves'
  | 'cities'
  | 'infrastructure'

/**
 * features === null: опубликованной геометрии нет.
 * Рисовать такой слой нельзя: на странице остаётся подпись «нет данных».
 */
export interface ZambiaLayer {
  id: ZambiaLayerId
  label: string
  features: readonly Feature<Geometry>[] | null
}

export const ZAMBIA_LAYERS: readonly ZambiaLayer[] = [
  { id: 'relief', label: 'Рельеф', features: null },
  { id: 'corridors', label: 'Транспортные коридоры', features: null },
  { id: 'reserves', label: 'Разведанные запасы', features: null },
  { id: 'cities', label: 'Главные города', features: null },
  { id: 'infrastructure', label: 'Государственная инфраструктура', features: null },
]

/** ISO 3166-1 numeric в countries-110m.json (world-atlas id). */
export const ZAMBIA_NUMERIC_ID = '894'

import mapFile from '../data/zambia-map.json'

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

export const ZAMBIA_LAYERS: readonly { id: ZambiaLayerId; label: string }[] = [
  { id: 'relief', label: 'Рельеф' },
  { id: 'corridors', label: 'Транспортные коридоры' },
  { id: 'reserves', label: 'Разведанные запасы' },
  { id: 'cities', label: 'Главные города' },
  { id: 'infrastructure', label: 'Государственная инфраструктура' },
]

/** ISO 3166-1 numeric в countries-110m.json (world-atlas id). */
export const ZAMBIA_NUMERIC_ID = '894'

export const zambiaRelief = mapFile.relief
export const zambiaCorridors = mapFile.corridors
export const zambiaReserves = mapFile.reserves
export const zambiaCities = mapFile.cities
export const zambiaInfrastructure = mapFile.infrastructure

export function zambiaLayerHasData(id: ZambiaLayerId): boolean {
  if (id === 'relief') return Boolean(zambiaRelief?.href)
  if (id === 'corridors') return zambiaCorridors.length > 0
  if (id === 'reserves') return zambiaReserves.length > 0
  if (id === 'cities') return zambiaCities.length > 0
  return zambiaInfrastructure.length > 0
}

export interface ZambiaSource {
  id: string
  label: string
  text: string
  href: string
  link: string
}

export const ZAMBIA_SOURCES: readonly ZambiaSource[] = [
  {
    id: 'relief',
    label: 'Рельеф',
    text: 'Natural Earth, растр GRAY_50M_SR_W (отмывка 1:50m). Кадр взят по мировому файлу вокруг контура. Общественное достояние.',
    href: 'https://naturalearth.s3.amazonaws.com/50m_raster/GRAY_50M_SR_W.zip',
    link: 'GRAY_50M_SR_W.zip',
  },
  {
    id: 'corridors',
    label: 'Транспортные коридоры',
    text: 'Natural Earth 1:10m: дороги с min_zoom 3.0 и железные дороги с disp_scale 1:80m. На карте их пересечение с контуром Замбии. Общественное достояние.',
    href: 'https://www.naturalearthdata.com/downloads/10m-cultural-vectors/',
    link: 'naturalearthdata.com',
  },
  {
    id: 'reserves',
    label: 'Разведанные запасы',
    text: 'USGS Mineral Resources Data System, country Zambia, dev_stat Producer или Past Producer. Ограничений доступа нет.',
    href: 'https://mrdata.usgs.gov/mrds/',
    link: 'mrdata.usgs.gov',
  },
  {
    id: 'cities',
    label: 'Главные города',
    text: 'Natural Earth 1:50m populated places, ADM0_A3 ZMB, v5.1.2. Подписи - поле NAME_RU того же файла. Общественное достояние.',
    href: 'https://www.naturalearthdata.com/downloads/50m-cultural-vectors/',
    link: 'naturalearthdata.com',
  },
  {
    id: 'infrastructure',
    label: 'Государственная инфраструктура',
    text: 'Global Power Plant Database v1.3.0, country ZMB, owner ZESCO. Global Energy Observatory, Google, KTH, Enipedia, World Resources Institute, 2021. CC BY 4.0.',
    href: 'https://datasets.wri.org/datasets/global-power-plant-database',
    link: 'datasets.wri.org',
  },
  {
    id: 'outline',
    label: 'Контур',
    text: 'countries-110m.json, id 894 (world-atlas).',
    href: 'https://github.com/topojson/world-atlas',
    link: 'world-atlas',
  },
]

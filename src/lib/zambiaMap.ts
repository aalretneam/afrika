import mapFile from '../data/zambia-map.json'

/** Страница увеличенной карты. Другие страны этот путь не используют. */
export const ZAMBIA_MAP_PATH = '/zambia'

export function isZambiaMapPath(pathname: string): boolean {
  return pathname === ZAMBIA_MAP_PATH || pathname === `${ZAMBIA_MAP_PATH}/`
}

export type ZambiaLayerId =
  | 'satellite'
  | 'cover'
  | 'relief'
  | 'corridors'
  | 'reserves'
  | 'cities'
  | 'infrastructure'

export const ZAMBIA_LAYERS: readonly { id: ZambiaLayerId; label: string }[] = [
  { id: 'satellite', label: 'Спутник' },
  { id: 'cover', label: 'Покров WorldCover' },
  { id: 'relief', label: 'Рельеф' },
  { id: 'corridors', label: 'Транспортные коридоры' },
  { id: 'reserves', label: 'Разведанные запасы' },
  { id: 'cities', label: 'Главные города' },
  { id: 'infrastructure', label: 'Государственная инфраструктура' },
]

/** ISO 3166-1 numeric в countries-110m.json (world-atlas id). */
export const ZAMBIA_NUMERIC_ID = '894'

export const zambiaRelief = mapFile.relief
export const zambiaSatellite = mapFile.satellite
export const zambiaCover = mapFile.cover
export const zambiaLakes = mapFile.lakes
export const zambiaRivers = mapFile.rivers
export const zambiaCorridors = mapFile.corridors
export const zambiaReserves = mapFile.reserves
export const zambiaCities = mapFile.cities
export const zambiaInfrastructure = mapFile.infrastructure
export const zambiaBufferDegrees = mapFile.bufferDegrees
export const zambiaFrame = mapFile.frame
export const zambiaNeighbors = mapFile.neighbors

export function zambiaPointLine(props: {
  label?: string
  detail?: string
  status?: string
  country?: string
  volume?: string
}): string {
  const extra = [props.detail, props.status, props.country, props.volume].filter(Boolean).join(', ')
  return extra ? `${props.label ?? ''} - ${extra}` : (props.label ?? '')
}

export function zambiaLayerHasData(id: ZambiaLayerId): boolean {
  if (id === 'satellite') return Boolean(zambiaSatellite?.href)
  if (id === 'cover') return Boolean(zambiaCover?.href)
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
    id: 'satellite',
    label: 'Спутник',
    text: 'Esri World Imagery, экспорт кадра буфера через ArcGIS REST MapServer. Атрибуция сервиса: Source: Esri, Vantor, Earthstar Geographics, and the GIS User Community. Бесплатный базовый слой Esri для публичных карт при указании источника. Условия и атрибуции данных Esri.',
    href: 'https://www.esri.com/en-us/legal/terms/data-attributions',
    link: 'esri.com/legal/terms/data-attributions',
  },
  {
    id: 'cover',
    label: 'Покров',
    text: 'ESA WorldCover 2021 v200. Цвет каждого класса взят из таблицы цветов Map.tif. Кадр 0.01 градуса: в ячейке класс, который занимает большую часть этой ячейки в тайле. Обрезано по буферу 1 градус вокруг контура Замбии. На карте слой включается отдельно. CC BY 4.0. Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium.',
    href: 'https://esa-worldcover.org/en',
    link: 'esa-worldcover.org',
  },
  {
    id: 'water',
    label: 'Вода',
    text: 'Natural Earth 1:10m lakes и rivers_lake_centerlines, пересечение с контуром Замбии. Подписи - поле name_ru. На карте вместе со слоем покрова. Общественное достояние.',
    href: 'https://www.naturalearthdata.com/downloads/10m-physical-vectors/',
    link: 'naturalearthdata.com',
  },
  {
    id: 'relief',
    label: 'Рельеф',
    text: 'Natural Earth, растр GRAY_50M_SR_W (отмывка 1:50m). Кадр взят по мировому файлу вокруг контура. На карте слой включается отдельно. Общественное достояние.',
    href: 'https://naturalearth.s3.amazonaws.com/50m_raster/GRAY_50M_SR_W.zip',
    link: 'GRAY_50M_SR_W.zip',
  },
  {
    id: 'corridors',
    label: 'Транспортные коридоры',
    text: 'Natural Earth 1:10m: дороги с min_zoom 3.0 и железные дороги с disp_scale 1:80m. На карте их пересечение с буфером 1 градус вокруг контура Замбии. Общественное достояние.',
    href: 'https://www.naturalearthdata.com/downloads/10m-cultural-vectors/',
    link: 'naturalearthdata.com',
  },
  {
    id: 'reserves',
    label: 'Разведанные запасы',
    text: 'USGS MRDS, dev_stat Producer или Past Producer, точки внутри буфера 1 градус вокруг контура Замбии, включая соседние страны. Тип сырья - commod1, commod2, commod3. Объём - карточка show-mrds.php: строка ресурса с наибольшим Estimate year (1850-2026) среди Total endowment, Total resources, Reserves, Measured, Demonstrated, Indicated, Inferred и строка Ore mined с наибольшим Year. Единицы скопированы из карточки. Год вне этого диапазона не берётся. Если такой строки нет, в перечне нет данных. В плоском CSV тоннажа нет.',
    href: 'https://mrdata.usgs.gov/mrds/',
    link: 'mrdata.usgs.gov',
  },
  {
    id: 'cities',
    label: 'Главные города',
    text: 'Natural Earth populated places, ADM0_A3 ZMB: все пункты 1:50m и пункты 1:10m с MIN_ZOOM не больше 6. Население в перечне - поле POP_MAX. Если поля нет, в строке нет данных. Подписи - NAME_RU. Общественное достояние.',
    href: 'https://www.naturalearthdata.com/downloads/50m-cultural-vectors/',
    link: 'naturalearthdata.com',
  },
  {
    id: 'infrastructure',
    label: 'Государственная инфраструктура',
    text: 'Global Power Plant Database v1.3.0, country ZMB, owner ZESCO. Мощность в перечне - поле capacity_mw, если оно заполнено. Global Energy Observatory, Google, KTH, Enipedia, World Resources Institute, 2021. CC BY 4.0.',
    href: 'https://datasets.wri.org/datasets/global-power-plant-database',
    link: 'datasets.wri.org',
  },
  {
    id: 'outline',
    label: 'Контур',
    text: 'countries-110m.json, id 894. Кадр - этот контур с буфером 1 градус. Подписи соседей - русские названия тех же id, что на общей карте. Страна, чей полигон накрывает саму Замбию, на кадр не берётся.',
    href: 'https://github.com/topojson/world-atlas',
    link: 'world-atlas',
  },
]

import data from '../data/tanzania-map.json'

export type Base = 'terrain' | 'satellite' | 'cover'
export const DEFAULT_LAYERS = {
  cities: true,
  roads: true,
  rail: true,
  provinces: true,
  water: true,
  plants: false,
  mines: false,
  foreign: false,
}
export type Layer = keyof typeof DEFAULT_LAYERS
export type PointLayer = 'cities' | 'plants' | 'mines' | 'foreign'

export type Geography = {
  outline: string
  neighbors: string
  provinces: { name: string; d: string; lon: number; lat: number }[]
  lakes: string
  rivers: string
  roads: string
  minor: string
  rail: string
}

export const TERRAIN = '/geo/tanzania-shade.webp'
export const { satellite, cover, shade } = data

const elements: Record<string, string> = {
  Tin: 'олово',
  Gold: 'золото',
  Copper: 'медь',
  Cobalt: 'кобальт',
  Uranium: 'уран',
  Platinum: 'платина',
  Palladium: 'палладий',
  Molybdenum: 'молибден',
  Lead: 'свинец',
  Silver: 'серебро',
  Manganese: 'марганец',
  Zinc: 'цинк',
  Cadmium: 'кадмий',
  Germanium: 'германий',
  Gallium: 'галлий',
  Rhenium: 'рений',
  Tungsten: 'вольфрам',
  Tantalum: 'тантал',
  'Niobium (Columbium)': 'ниобий',
  Lithium: 'литий',
}

export function countryName(country: string, en: boolean) {
  if (!country) return en ? 'Tanzania' : 'Танзания'
  return country
}

function toPoint(
  layer: PointLayer,
  item: (typeof data.cities)[number] | (typeof data.reserves)[number] | (typeof data.infrastructure)[number],
) {
  const p = item.properties
  const [lon, lat] = item.geometry.coordinates
  const country = ('country' in p && p.country) || ''
  const volume = 'volume' in p && p.volume !== 'нет данных' ? p.volume : ''
  const population = layer === 'cities' ? Number(String(p.detail).match(/\d+/)?.[0]) || null : null
  const detail = String(p.detail).replace(/\.0 МВт/g, ' МВт')
  const detailEn =
    layer === 'plants'
      ? detail.replace('гидро', 'Hydro').replace('жидкое топливо', 'Oil').replace('МВт', 'MW')
      : layer === 'cities'
        ? detail.replace('население', 'Population')
        : detail
            .split(', ')
            .map((key) => elements[key] ?? key)
            .join(', ')
  return {
    id: p.id,
    lon,
    lat,
    layer,
    country,
    volume,
    population,
    detail,
    detailEn,
    name: p.label,
    nameEn: layer === 'cities' ? p.title : p.label,
    capital: Boolean('capital' in p && p.capital),
    search: [p.label, p.title, detail, detailEn, countryName(country, false), countryName(country, true)]
      .join(' ')
      .toLowerCase(),
  }
}

export const points = [
  ...data.cities.map((i) => toPoint('cities', i)),
  ...data.infrastructure.map((i) => toPoint('plants', i)),
  ...data.reserves.map((i) => toPoint(i.properties.country ? 'foreign' : 'mines', i)),
]
export type MapPoint = (typeof points)[number]
export const pointCount = (layer: Layer) => points.filter((p) => p.layer === layer).length

export const provincesEn: Record<string, string> = {
  'Мбея': 'Mbeya',
  'Нджомбе': 'Njombe',
  'Рувума': 'Ruvuma',
  'Кигома': 'Kigoma',
  'Катави': 'Katavi',
  'Руква': 'Rukwa',
  'Кагера': 'Kagera',
  'Мтвара': 'Mtwara',
  'Мара': 'Mara',
  'Аруша': 'Arusha',
  'Килиманджаро': 'Kilimanjaro',
  'Танга': 'Tanga',
  'Линди': 'Lindi',
  'Пвани': 'Pwani',
  'Дар-эс-Салам': 'Dar es Salaam',
  'Занзибар Центрально-Южный': 'Zanzibar South and Central',
  'Занзибар Северный': 'Zanzibar North',
  'Занзибар Западный': 'Zanzibar West',
  'Пемба Южная': 'Pemba South',
  'Пемба Северная': 'Pemba North',
  'Морогоро': 'Morogoro',
  'Додома': 'Dodoma',
  'Маньяра': 'Manyara',
  'Сингида': 'Singida',
  'Табора': 'Tabora',
  'Иринга': 'Iringa',
  'Мванза': 'Mwanza',
  'Симию': 'Simiyu',
  'Гейта': 'Geita',
  'Шиньянга': 'Shinyanga',
}

export const sources = [
  [
    'Границы и города',
    'Boundaries and cities',
    'Natural Earth • Admin 0 & 1, Populated Places',
    'Границы страны показаны в масштабе исходных данных 1∶10 млн. Admin-1 Natural Earth для Танзании содержит 30 регионов. Сонгве в этом наборе Admin-1 нет. Подборка городов из наборов 1∶50 млн и 1∶10 млн. Поле POP_MAX не имеет единого года наблюдения.',
    'National boundaries at 1∶10m. Natural Earth admin-1 shows 30 regions. Songwe is not in this Admin-1 set. Selected places at 1∶50m and 1∶10m. POP_MAX has no common reference year.',
    'https://www.naturalearthdata.com/downloads/10m-cultural-vectors/',
  ],
  [
    'Рельеф',
    'Terrain',
    'Mapzen Terrain Tiles • AWS',
    'Модель высот Terrarium, уровень 8. Цвет отражает высоту, светотень рассчитана по уклону. Пространственное разрешение около 600 м.',
    'Terrarium heights at zoom 8. Elevation tints with derived shaded relief at approximately 600 m resolution.',
    'https://github.com/tilezen/joerd/blob/master/docs/attribution.md',
  ],
  [
    'Реки и озёра',
    'Rivers and lakes',
    'Natural Earth • Physical Vectors',
    'Крупные озёра и речная сеть. Исходный масштаб 1∶10 млн. Мелкие водотоки не показаны.',
    'Selected rivers and lakes at 1∶10m. Small tributaries are omitted.',
    'https://www.naturalearthdata.com/downloads/10m-physical-vectors/',
  ],
  [
    'Автодороги и железные дороги',
    'Roads and rail',
    'Natural Earth • Roads, Railroads',
    'Выборка дорог в пределах Танзании. Текущее состояние дорог и доступность участков нужно уточнять у операторов.',
    'Selected links inside Tanzania. They do not indicate current condition or service availability.',
    'https://www.naturalearthdata.com/downloads/10m-cultural-vectors/',
  ],
  [
    'Электростанции',
    'Power plants',
    'WRI • Global Power Plant Database v1.3.0',
    'Станции с country=TZA, оставленные только если точка лежит внутри полигона Танзании. Указана установленная мощность. Данные не охватывают все станции страны.',
    'GPDD sites tagged TZA and located inside the national polygon. Nameplate capacity only.',
    'https://datasets.wri.org/datasets/global-power-plant-database',
  ],
  [
    'Горные объекты',
    'Mining sites',
    'USGS • Mineral Resources Data System',
    'Слой пуст: выгрузка USGS MRDS с этой машины не получена. Координаты объектов не подставлялись.',
    'The layer is empty: the USGS MRDS extract was not retrieved. No mine coordinates were invented.',
    'https://mrdata.usgs.gov/mrds/',
  ],
  [
    'Спутниковые снимки',
    'Satellite imagery',
    'Esri • World Imagery',
    'Мозаика снимков разных дат. Кадр обрезан по рамке страны. ' + data.satellite.attribution + '.',
    'Mosaic of imagery from different dates, clipped to the country frame. ' + data.satellite.attribution + '.',
    data.satellite.terms,
  ],
  [
    'Наземный покров',
    'Land cover',
    'ESA • WorldCover 2021 v200',
    'Показан преобладающий класс покрова в ячейке 0,01°. CC BY 4.0.',
    'Dominant land cover per 0.01° cell. CC BY 4.0.',
    'https://esa-worldcover.org/en',
  ],
] as const

export type Confidence = 'high' | 'medium' | 'low' | 'none'

/** Режим вкладок карты */
export type MapTab =
  | 'trade'
  | 'socio'
  | 'vts'
  | 'energy'
  | 'agro'
  | 'logistics'
  | 'currency'

/** Фактор колебаний курса (курируемый / из открытых рядов) */
export type FxFactorKind =
  | 'commodity'
  | 'inflation'
  | 'reserves'
  | 'capital_controls'
  | 'regime'

export interface FxFactor {
  kind: FxFactorKind
  /** Годы / период, напр. "2022–2023" */
  years: string
  text: string
  sourceUrl?: string
  asOf?: string
}

/** Курс валют / FX (~5 лет) + факторы + ЦБ */
export interface CurrencyProfile {
  summary: string
  currencyCode?: string
  currencyName?: string
  /** Ряды fxUsd / fxEur для LineChart */
  series: MetricSeries[]
  /** Явный gap, если ряда нет (ESH, SOM, …) */
  seriesGap?: string
  factors: FxFactor[]
  /** ЦБ / курсовые ЛПР (институции; персоналии только если курированы) */
  decisionMakers?: DecisionMaker[]
  facts: EconomyFact[]
  confidence: Confidence
  sources?: string[]
  note?: string
  asOf?: string
  sourceUrl?: string
}

export interface DefenseYear {
  /** Год слота в таблице бюджета */
  year: number
  /** Год наблюдения, если он не совпадает со слотом */
  observationYear?: number
  usdMillion: number | null
  /** Точная величина WDI, USD, если она есть в выпуске */
  exactUsd?: number | null
  /**
   * wdi — подпись равна выпуску WDI;
   * published-rounding — опубликованное округление до $0,1 млрд, точная величина рядом;
   * other — другой источник, не этот ряд WDI.
   */
  milexBasis?: 'wdi' | 'published-rounding' | 'other'
  pctGdp?: number | null
  note?: string
  asOf?: string
  sourceUrl?: string
}

export interface Supplier {
  country: string
  items: string
  confidence: Confidence
  note?: string
  asOf?: string
  sourceUrl?: string
}

export interface EconomyFact {
  label: string
  value: string
  /** Год или дата среза (предпочтительно asOf; year — совместимость) */
  year?: string
  asOf?: string
  note?: string
  /** URL открытого источника для цифры/факта */
  sourceUrl?: string
  /** Единица, привязанная к коду показателя (не выводится из величины) */
  unit?: string
  /**
   * editorial — своего URL нет, тезис не установлен.
   * Дата в checkedAt — день этой пометки, не подтверждение содержания.
   */
  factStatus?: 'cited' | 'editorial'
  checkedAt?: string
}

/** Цитируемое текстовое поле энергетики (опциональная метаданные) */
export interface CitedValue {
  text: string
  asOf?: string
  sourceUrl?: string
}

export interface TradePartner {
  role: 'export' | 'import'
  partners: string
  year?: string
  goods?: string
  note?: string
  asOf?: string
  sourceUrl?: string
  /** Доли топ-партнёров, если есть открытый ряд (BACI/WITS) */
  partnerShares?: {
    name: string
    iso3?: string
    pct: number | null
    valueUsd?: string | null
  }[]
}

export interface DecisionMaker {
  name: string
  role: string
  note?: string
  confidence: Confidence
  asOf?: string
  sourceUrl?: string
  /** Дата проверки. Без неё запись не является установленным фактом. */
  checkedAt?: string
}

export interface Agreement {
  title: string
  year?: string
  parties?: string
  status: string
  confidence: Confidence
  note?: string
  asOf?: string
  sourceUrl?: string
}

export interface MarketChannel {
  channel: string
  when: string
  note?: string
  asOf?: string
  sourceUrl?: string
}

export interface MarketNeed {
  rank: number
  need: string
  why: string
  confidence: Confidence
  basis?: string
  asOf?: string
  sourceUrl?: string
}

/** Топ партнёр по торговле и/или ВТС — для оценки зависимости */
export interface CooperationPartner {
  rank: number
  country: string
  /** ISO3 партнёра, если страна однозначно сопоставлена */
  iso3?: string
  /** торговля / оборона / оба */
  kind: 'trade' | 'defense' | 'both'
  year?: string
  exportValue?: string | null
  importValue?: string | null
  turnover?: string | null
  /** гражданские/сырьевые товары */
  tradeGoods?: string | null
  /** военная продукция / ВТС — или «нет данных» */
  militaryProducts?: string | null
  note?: string
  confidence: Confidence
  source?: string
}

export interface EnergyActor {
  name: string
  role: string
  note?: string
  confidence?: Confidence
  asOf?: string
  sourceUrl?: string
  /** Дата проверки. Без неё участие компании не является установленным фактом. */
  checkedAt?: string
}

export interface EnergyProject {
  name: string
  status: string
  note?: string
  asOf?: string
  sourceUrl?: string
  /** Дата проверки. Без неё проект не является установленным фактом. */
  checkedAt?: string
}

/** Энергетика / углеводороды / смежные ресурсы */
export interface EnergyProfile {
  summary: string
  oilProduction: string | null
  gasProduction: string | null
  reserves: string | null
  exploration: string | null
  /** доля энергетики / нефтепродуктов / mining в экспорте */
  exportShare: string | null
  /** добыча ключевых энергопереходных минералов, если релевантно */
  minerals: string | null
  electricity: string | null
  infrastructure: string | null
  buyers: EnergyActor[]
  suppliers: EnergyActor[]
  keyProjects: EnergyProject[]
  decisionMakers: DecisionMaker[]
  facts: EconomyFact[]
  confidence: Confidence
  sources?: string[]
  note?: string
}

/** Точка числового ряда для SVG-графиков (print-friendly) */
export interface SeriesPoint {
  year: number
  value: number
}

/** Числовой ряд + метаданные источника */
export interface MetricSeries {
  /** Стабильный id: gdpUsd | population | milex | electricity | … */
  id: string
  label: string
  unit: string
  points: SeriesPoint[]
  asOf?: string
  sourceUrl?: string
  note?: string
  /** Прокси / альтернативный источник (ESH и т.п.) */
  proxy?: boolean
  /** Разрыв единиц: линия не соединяет точки по разные стороны afterYear */
  breaks?: {
    afterYear: number
    transitionYear?: number
    label: string
    beforeUnit?: string
    afterUnit?: string
  }[]
}

/** Доля для бар-чарта (партнёры / commodity) */
export interface ShareBar {
  name: string
  pct: number
  valueLabel?: string
}

/** Социоэкономика / макро */
export interface SocioProfile {
  summary: string
  /** Ключевые факты (ВВП, население, безработица, бедность, …) */
  facts: EconomyFact[]
  /** Ряды для графиков в справке / спарклайнах */
  series: MetricSeries[]
  /** Топ экспорт-партнёры для бар-чарта (если есть) */
  exportPartnerBars?: ShareBar[]
  /** Commodity shares экспорта (топливо / еда / руды) */
  commodityBars?: ShareBar[]
  /** ЛПР макро / финансы / статистика */
  decisionMakers?: DecisionMaker[]
  confidence: Confidence
  sources?: string[]
  note?: string
  asOf?: string
  sourceUrl?: string
}

/** АПК / продовольствие */
export interface AgroProfile {
  summary: string
  /** Ключевые культуры / продукты */
  crops: string | null
  /** Экспорт продовольствия / с/х сырья */
  foodExport: string | null
  /** Импорт еды / зависимость */
  foodImport: string | null
  /** Удобрения (потребление / импорт) */
  fertilizers: string | null
  /** Риски (засуха, вредители, конфликт, цены) */
  risks: string | null
  facts: EconomyFact[]
  /** ЛПР АПК / продовольственной безопасности */
  decisionMakers?: DecisionMaker[]
  confidence: Confidence
  sources?: string[]
  note?: string
  asOf?: string
  sourceUrl?: string
}

export interface LogisticsNode {
  name: string
  kind: 'port' | 'rail' | 'road' | 'corridor' | 'airport' | 'pipeline' | 'other'
  note?: string
  asOf?: string
  sourceUrl?: string
}

/** Транспорт / коридоры / логистика добычи */
export interface LogisticsProfile {
  summary: string
  ports: LogisticsNode[]
  corridors: LogisticsNode[]
  rail: LogisticsNode[]
  bottlenecks: string[]
  /** Связка с mining / oil / gas экспортом */
  miningOilLink: string | null
  facts: EconomyFact[]
  /** ЛПР транспорта / портов / коридоров */
  decisionMakers?: DecisionMaker[]
  confidence: Confidence
  sources?: string[]
  note?: string
  asOf?: string
  sourceUrl?: string
}

export interface CountryProfile {
  iso3: string
  isoNumeric: string
  nameRu: string
  nameEn: string
  focus?: boolean
  neighbor?: boolean
  dataLevel: 'rich' | 'partial' | 'minimal'
  summary: string
  defenseBudget: DefenseYear[]
  suppliers: Supplier[]
  products: string[]
  economy: EconomyFact[]
  trade: TradePartner[]
  /** ЛПР торговли / таможни / внешней коммерции */
  tradeDecisionMakers?: DecisionMaker[]
  /** Социоэкономика / макро (WDI + честные прокси для ESH) */
  socioeconomics?: SocioProfile
  /** Топ‑5 стран сотрудничества (торговля + ВТС, где известно) */
  cooperationTop5: CooperationPartner[]
  energy: EnergyProfile
  agriculture?: AgroProfile
  logistics?: LogisticsProfile
  /** Курс валют / FX + факторы колебаний */
  currency?: CurrencyProfile
  /** ЛПР / структуры ВТС (оборона) */
  decisionMakers: DecisionMaker[]
  agreements: Agreement[]
  marketChannels?: MarketChannel[]
  marketNeeds?: MarketNeed[]
  redFlags?: string[]
  /** Короткие проверяемые факты (зависимости, узкие места, малоизвестное) */
  interestingFacts?: EconomyFact[]
  sources: string[]
  caveats?: string[]
}

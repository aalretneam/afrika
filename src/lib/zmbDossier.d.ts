import type { RightsRegistry } from './rightsModel.mjs'

export interface ZambiaPart {
  name: string
  indicator: string
  pct: number
  sourceUrl?: string
  release?: string
}

export interface ZambiaConcentration {
  year: number
  parts: ZambiaPart[]
  sum: number
  residual: number
  lower: number
  upper: number
  release: string
  sourceUrl: string
}

export interface ZambiaPartners {
  year: number
  direction: string
  rows: { name: string; iso3?: string; pct: number }[]
  topSum: number
  tail: number
  release: string
  sourceUrl: string
}

export interface ZambiaAccountRow {
  year: number
  gdp: number | null
  exp: number | null
  imp: number | null
  balance: number | null
  openness: number | null
  gdpYoy: number | null
  expYoy: number | null
  impYoy: number | null
}

export interface ZambiaGrowthPoint {
  year: number
  value: number
  displayDigits: number
  oneDecimal: number
}

export interface ZambiaPage {
  id: string
  kicker: string
  heading: string
  paragraphs: string[]
}

export interface ZambiaDossier {
  iso: string
  title: string
  version: string
  date: string
  forSale: boolean
  usedSeries: string[]
  metrics: {
    exportConcentration: ZambiaConcentration | null
    budgetExecution: null
    reservesMonths: null
    fx: null
    milex: null
    merchandiseUsd: null
  }
  concentrationYears: ZambiaConcentration[]
  concentration: ZambiaConcentration | null
  exportPartners: ZambiaPartners | null
  importPartners: ZambiaPartners | null
  importShares: { year: number; cells: { name: string; indicator: string; pct: number | null }[] }[]
  metalsImportMissing: boolean
  growth: {
    points: ZambiaGrowthPoint[]
    lastupdated: string
    retrievedAt: string
    sourceUrl: string
    indicatorPage: string
  } | null
  accounts: {
    rows: ZambiaAccountRow[]
    gdpRelease: string
    gdpSourceUrl: string
    expSourceUrl: string
    impSourceUrl: string
    release: string
  } | null
  sample: { pages: ZambiaPage[] } | null
  conclusions: string[]
}

export function buildZambiaDossier(input: {
  iso: string
  observations: unknown
  growthFile: unknown
  registry: RightsRegistry
}): ZambiaDossier | null

export function fmtShare(value: number): string

import type { RightsRegistry } from './rightsModel.mjs'

export function fmtNum(value: number, digits: number): string
export function fmtExact(value: number): string

export interface DossierPart {
  name: string
  indicator: string
  pct: number
  sourceUrl: string
  release: string
}

export interface DossierConcentration {
  year: number
  parts: DossierPart[]
  sum: number
  residual: number
  lower: number
  upper: number
  release: string
  sourceUrl: string
}

export interface DossierPartners {
  year: number
  rows: { name: string; iso3?: string; pct: number }[]
  topSum: number
  tail: number
  release: string
  sourceUrl: string
}

export interface DossierGrowth {
  points: { year: number; value: number; displayDigits: number }[]
  lastupdated: string
  retrievedAt: string
  sourceUrl: string
  indicatorPage: string
}

export interface DossierStatute {
  document: { title: string; publisher: string; place: string; dated: string; language: string; url: string }
  table: { pdfPage: number; printedPage: string; section: string; sourceLine: string }
  prose: { pdfPage: number; printedPage: string; growthPct: number; inflationPct: number; fxFcPerUsd: number }
  totals: {
    pdfPage: number
    printedPage: string
    section: string
    law2025BillionFc: number
    law2025BillionUsdStated: number
    voted2024BillionFc: number
    voted2024BillionUsdStated: number
    increasePctStated: number
    budgetGeneral2025BillionFc: number
    budgetGeneral2024BillionFc: number
    generalIncreasePctStated: number
  }
  expenditure: {
    pdfPage: number
    printedPage: string
    currentBillionFc: number
    investmentBillionFc: number
    exceptionalBillionFc: number
    statedSharesPct: number[]
  }
  columns: {
    y2023: { year: number; status: string; growth: number; fx: number }
    y2024Actualise: { year: number; status: string; growth: number; fx: number }
    y2024Initial: { year: number; status: string; growth: number; fx: number }
    y2025: { year: number; status: string; growth: number; fx: number }
  }
  blockSum: number
  shares: number[]
  increase: number
  usdFromProjection: number
  usdFromInitial: number
  usdFromActualise: number
}

export interface DossierPage {
  id: string
  kicker: string
  heading: string
  paragraphs: string[]
}

export interface DossierModel {
  iso: string
  title: string
  version: string
  date: string
  forSale: boolean
  usedSeries: string[]
  metrics: {
    exportConcentration: DossierConcentration | null
    budgetExecution: null
    reservesMonths: null
    realGrowthBesideRate: {
      pairs: {
        year: number
        status: string
        lawGrowth: number
        lawFx: number
        wdi: number
        wdiOneDecimal: number
        gap: number
      }[]
      gap2024: { gap: number } | null
    } | null
  }
  concentration: DossierConcentration | null
  partners: DossierPartners | null
  importPartners: DossierPartners | null
  importShares: { year: number; fuel: number | null; food: number | null }[]
  growth: DossierGrowth | null
  statute: DossierStatute | null
  sample: { pages: DossierPage[] } | null
  conclusions: string[]
}

export function buildDossierModel(input: {
  iso: string
  observations: unknown
  growthFile: unknown
  loi: unknown
  registry: RightsRegistry
}): DossierModel | null

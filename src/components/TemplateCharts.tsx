import {
  readCommodityChart,
  readPartnerBars,
  readPartnerSlice,
  readSeries,
} from '../lib/observations'
import { hyphenate } from '../lib/templateText'
import type { CountryProfile } from '../types'
import { BarChart, LineChart } from './Charts'

export function ObservedLines({
  country,
  items,
}: {
  country: CountryProfile
  items: readonly { id: string; label: string; cite: string }[]
}) {
  const charts = items.flatMap((item) => {
    const series = readSeries(country, item.id)
    if (!series || series.points.length < 2) return []
    return [{ item, series }]
  })
  if (!charts.length) return null
  return (
    <div className="detailed-brief__charts">
      {charts.map(({ item, series }) => (
        <LineChart
          key={item.id}
          series={{
            ...series,
            label: item.label,
            asOf: series.asOf ? hyphenate(series.asOf) : series.asOf,
            note: series.note ? hyphenate(series.note) : series.note,
          }}
          cite={item.cite}
        />
      ))}
    </div>
  )
}

export function PartnerBars({
  country,
  direction,
  title,
}: {
  country: CountryProfile
  direction: 'export' | 'import'
  title: string
}) {
  const bars = readPartnerBars(country, direction)
  if (bars.length < 1) return null
  const slice = readPartnerSlice(country, direction)
  return (
    <BarChart
      title={title}
      bars={bars.map((bar) => ({ ...bar, name: hyphenate(bar.name) }))}
      asOf={slice.year}
      sourceUrl={slice.sourceUrl}
      cite="CEPII, BACI"
    />
  )
}

export function CommodityBars({ country }: { country: CountryProfile }) {
  const chart = readCommodityChart(country)
  if (!chart?.bars.length) return null
  return (
    <BarChart
      title="Состав товарного экспорта"
      bars={chart.bars.map((bar) => ({ ...bar, name: hyphenate(bar.name) }))}
      asOf={chart.asOf ? hyphenate(chart.asOf) : chart.asOf}
      sourceUrl={chart.sourceUrl}
      note={chart.note ? hyphenate(chart.note) : chart.note}
      cite="UN Comtrade"
    />
  )
}

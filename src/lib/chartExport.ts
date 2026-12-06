export interface ChartExportMeta {
  title: string
  /** Уже с подписью, например «Дата: 2015–2024». */
  dateLine: string
  /** Уже с подписью, например «Источник: https://…». */
  sourceLine: string
}

export function seriesDate(series: { asOf?: string; points?: { year: number }[] }): string {
  const asOf = series.asOf?.trim()
  if (asOf) return asOf
  const years = (series.points ?? [])
    .map((point) => point.year)
    .filter((year) => Number.isFinite(year))
    .sort((a, b) => a - b)
  if (!years.length) return ''
  return years[0] === years[years.length - 1] ? String(years[0]) : `${years[0]}–${years[years.length - 1]}`
}

export function seriesSource(series: { sourceUrl?: string; note?: string }): string {
  const url = series.sourceUrl?.trim()
  if (url) return url
  return series.note?.trim() ?? ''
}

function paint(clone: SVGSVGElement): void {
  const drop = clone.querySelectorAll('.chart__hit')
  drop.forEach((node) => node.remove())
  clone.querySelectorAll('.chart__path').forEach((node) => {
    node.setAttribute('stroke', '#b86b3c')
    node.setAttribute('fill', 'none')
    node.setAttribute('stroke-width', '2')
  })
  clone.querySelectorAll('.chart__area').forEach((node) => {
    node.setAttribute('fill', 'rgba(184, 107, 60, 0.18)')
    node.setAttribute('stroke', 'none')
  })
  clone.querySelectorAll('.chart__grid').forEach((node) => {
    node.setAttribute('stroke', '#d5d0c6')
    node.setAttribute('stroke-width', '1')
  })
  clone.querySelectorAll('.chart__bar').forEach((node) => {
    node.setAttribute('fill', '#b86b3c')
    node.setAttribute('stroke', 'none')
  })
  clone.querySelectorAll('.chart__dot').forEach((node) => {
    node.setAttribute('fill', '#b86b3c')
    node.setAttribute('stroke', 'none')
  })
  clone.querySelectorAll('.chart__tick, .chart__value, .chart__transition').forEach((node) => {
    node.setAttribute('fill', '#1c2420')
    node.setAttribute('font-family', 'sans-serif')
  })
}

function fileName(title: string): string {
  const slug = title
    .trim()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80)
  return `${slug || 'chart'}.svg`
}

/** Скачивает SVG выбранного графика. Дата и источник записаны в файл. */
export function downloadChartSvgs(svgs: SVGSVGElement[], meta: ChartExportMeta): void {
  if (!svgs.length) return
  const clones = svgs.map((svg) => {
    const clone = svg.cloneNode(true) as SVGSVGElement
    paint(clone)
    return clone
  })
  const widths = clones.map((svg) => svg.viewBox.baseVal.width || 420)
  const heights = clones.map((svg) => svg.viewBox.baseVal.height || 120)
  const textWidth = Math.max(meta.dateLine.length, meta.sourceLine.length) * 4.7 + 16
  const width = Math.max(...widths, textWidth, 280)
  const gap = 8
  const footer = 36
  const body = heights.reduce((sum, height) => sum + height, 0) + gap * Math.max(0, clones.length - 1)
  const height = body + footer
  const root = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  root.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
  root.setAttribute('width', String(Math.ceil(width)))
  root.setAttribute('height', String(Math.ceil(height)))
  root.setAttribute('viewBox', `0 0 ${width} ${height}`)
  const desc = document.createElementNS('http://www.w3.org/2000/svg', 'desc')
  desc.textContent = `${meta.title}. ${meta.dateLine}. ${meta.sourceLine}`
  root.appendChild(desc)
  let y = 0
  clones.forEach((clone, index) => {
    const wrap = document.createElementNS('http://www.w3.org/2000/svg', 'g')
    wrap.setAttribute('transform', `translate(0 ${y})`)
    while (clone.firstChild) wrap.appendChild(clone.firstChild)
    root.appendChild(wrap)
    y += heights[index] + gap
  })
  const date = document.createElementNS('http://www.w3.org/2000/svg', 'text')
  date.setAttribute('x', '8')
  date.setAttribute('y', String(body + 14))
  date.setAttribute('fill', '#1c2420')
  date.setAttribute('font-size', '11')
  date.setAttribute('font-family', 'sans-serif')
  date.textContent = meta.dateLine
  const source = document.createElementNS('http://www.w3.org/2000/svg', 'text')
  source.setAttribute('x', '8')
  source.setAttribute('y', String(body + 28))
  source.setAttribute('fill', '#1c2420')
  source.setAttribute('font-size', '10')
  source.setAttribute('font-family', 'sans-serif')
  source.textContent = meta.sourceLine
  root.appendChild(date)
  root.appendChild(source)
  const xml = new XMLSerializer().serializeToString(root)
  const blob = new Blob([`<?xml version="1.0" encoding="UTF-8"?>\n${xml}`], {
    type: 'image/svg+xml',
  })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName(meta.title)
  link.click()
  URL.revokeObjectURL(url)
}

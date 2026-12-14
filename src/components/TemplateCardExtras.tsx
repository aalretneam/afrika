import { TEMPLATE_ISSUE_LABEL } from '../content/templateCountries'
import { ND, fmtCompactUsd, fmtPct, hyphenate, observed, topPartner } from '../lib/templateText'
import type { CountryProfile } from '../types'
import { ObservedLines } from './TemplateCharts'

const ENERGY = [
  { id: 'electricity', label: 'Доступ к электричеству, всё население', cite: 'Всемирный банк' },
  { id: 'wdi:TM.VAL.FUEL.ZS.UN', label: 'Топливо в стоимости товарного импорта', cite: 'UN Comtrade' },
  { id: 'wdi:TX.VAL.FUEL.ZS.UN', label: 'Топливо в стоимости товарного экспорта', cite: 'UN Comtrade' },
  { id: 'wdi:EG.FEC.RNEW.ZS', label: 'ВИЭ в конечном энергопотреблении', cite: 'Всемирный банк' },
  { id: 'wdi:NY.GDP.PETR.RT.ZS', label: 'Нефтяная рента в ВВП', cite: 'Всемирный банк' },
] as const

const AGRO = [
  { id: 'wdi:NV.AGR.TOTL.ZS', label: 'Сельское хозяйство, лес и рыба, доля ВВП', cite: 'Всемирный банк' },
  { id: 'wdi:AG.CON.FERT.ZS', label: 'Удобрения, кг на гектар пашни', cite: 'FAO' },
  { id: 'wdi:TX.VAL.FOOD.ZS.UN', label: 'Продовольствие в товарном экспорте', cite: 'UN Comtrade' },
  { id: 'wdi:TM.VAL.FOOD.ZS.UN', label: 'Продовольствие в товарном импорте', cite: 'UN Comtrade' },
  { id: 'wdi:SN.ITK.DEFC.ZS', label: 'Недоедание', cite: 'FAO' },
] as const

export function TemplateTradeLead({ country }: { country: CountryProfile }) {
  const buyer = topPartner(country, 'export')
  return (
    <p>
      {country.nameRu} · {TEMPLATE_ISSUE_LABEL}.{' '}
      {buyer
        ? `Крупнейший покупатель среза BACI - ${buyer.name}, ${fmtPct(buyer.pct)}. Остальные доли - на графике, не списком.`
        : `Доли покупателей: ${ND}.`}
    </p>
  )
}

export function TemplateVtsLead({ country }: { country: CountryProfile }) {
  const milex = observed(country, 'milex')
  return (
    <p>
      {milex
        ? `Оценка SIPRI за ${milex.year} год - ${fmtCompactUsd(milex.value)}. Это не ассигнование закона. Закон и касса - ${ND}.`
        : `Оценка военных расходов, закон и касса - ${ND}.`}
    </p>
  )
}

export function TemplateEnergyExtra({ country }: { country: CountryProfile }) {
  return (
    <>
      <p>
        {country.energy.minerals ? hyphenate(country.energy.minerals) : `Добыча отдельных минералов: ${ND}.`} Ряды ниже
        не повторяются списком.
      </p>
      <ObservedLines country={country} items={ENERGY} />
    </>
  )
}

export function TemplateAgroCharts({ country }: { country: CountryProfile }) {
  return <ObservedLines country={country} items={AGRO} />
}

export function TemplateLogisticsExtra({ country }: { country: CountryProfile }) {
  return (
    <ObservedLines
      country={country}
      items={[{ id: 'wdi:LP.LPI.OVRL.XQ', label: 'Индекс эффективности логистики', cite: 'Всемирный банк' }]}
    />
  )
}

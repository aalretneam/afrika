import { readSeries } from '../lib/observations'
import type { CountryProfile } from '../types'
import { LineChart } from './Charts'

const ENERGY_CHARTS = [
  ['electricity', 'Доступ к электричеству, всё население'],
  ['wdi:TM.VAL.FUEL.ZS.UN', 'Топливо в стоимости товарного импорта'],
  ['wdi:TX.VAL.FUEL.ZS.UN', 'Топливо в стоимости товарного экспорта'],
  ['wdi:EG.FEC.RNEW.ZS', 'ВИЭ в конечном энергопотреблении'],
  ['wdi:NY.GDP.PETR.RT.ZS', 'Нефтяная рента в ВВП'],
] as const

const AGRO_CHARTS = [
  ['wdi:NV.AGR.TOTL.ZS', 'Сельское хозяйство, лес и рыба, доля ВВП'],
  ['wdi:AG.CON.FERT.ZS', 'Удобрения, кг на гектар пашни'],
  ['wdi:TX.VAL.FOOD.ZS.UN', 'Продовольствие в товарном экспорте'],
  ['wdi:TM.VAL.FOOD.ZS.UN', 'Продовольствие в товарном импорте'],
  ['wdi:SN.ITK.DEFC.ZS', 'Недоедание'],
] as const

function SeriesCharts({
  country,
  charts,
}: {
  country: CountryProfile
  charts: readonly (readonly [string, string])[]
}) {
  return (
    <div className="detailed-brief__charts">
      {charts.map(([id, label]) => {
        const series = readSeries(country, id)
        if (!series || series.points.length < 2) return null
        return <LineChart key={id} series={{ ...series, label }} cite="Всемирный банк" />
      })}
    </div>
  )
}

export function NamEnergyExtra({ country }: { country: CountryProfile }) {
  return (
    <>
      <p>
        Промышленной добычи нефти нет. Первая нефть Venus около 2030 года - план после FID. Доступ к электричеству в 2024
        году - 59,3% населения. NamPower 29.09.2026 назвала собственную установленную мощность 563,5 МВт. Топливо в
        товарном импорте: 15,9% в 2024 году и 13,4% в 2025-м.
      </p>
      <SeriesCharts country={country} charts={ENERGY_CHARTS} />
      <p className="muted small">
        Источник: <a href="https://data.worldbank.org/indicator/EG.ELC.ACCS.ZS">Всемирный банк, доступ к электричеству</a>
        . NamPower, заявление 29.09.2026.
      </p>
    </>
  )
}

export function NamAgroCharts({ country }: { country: CountryProfile }) {
  return <SeriesCharts country={country} charts={AGRO_CHARTS} />
}

export function NamLogisticsExtra({ country }: { country: CountryProfile }) {
  const lpi = readSeries(country, 'wdi:LP.LPI.OVRL.XQ')
  return (
    <>
      <p>
        Главный морской вход - Уолфиш-Бей. В 2025/26 году Namport обработала 365 190 TEU. Контейнерная мощность терминала
        в годовом отчёте - 750 000 TEU. Людериц - второй порт. Срока и тарифа конкретного рейса в этих рядах нет.
      </p>
      {lpi && lpi.points.length >= 2 ? (
        <LineChart series={{ ...lpi, label: 'Индекс эффективности логистики' }} cite="Всемирный банк" />
      ) : null}
      <p className="muted small">
        Источник: <a href="https://www.namport.com.na/">Namport, Integrated Annual Report 2026</a>.
      </p>
    </>
  )
}

export function NamVtsLead() {
  return (
    <>
      <p className="eyebrow">Намибия · 2025</p>
      <p>
        Оценка SIPRI за 2025 год - 411 млн долларов. Закон назначает на оборону 7 535,5 млн намибийских долларов, поправка
        09.12.2026 - 7 719,484 млн. Это ассигнование, не касса и не сумма контрактов. Денежный объём военно-технического
        сотрудничества одной цифрой не установлен.
      </p>
    </>
  )
}

export function NamTradeLead() {
  return (
    <>
      <p className="eyebrow">Намибия · 2024</p>
      <p>
        В 2024 году руды и металлы - 32,3% товарного экспорта. Крупнейший покупатель в BACI - Китай, 22,8% суммы
        партнёров. Крупнейший поставщик импорта в том же срезе - ЮАР, 39,0%. Товарное сальдо карточки и национальные счета
        товаров и услуг - разные охваты. Оба оставлены.
      </p>
    </>
  )
}

export function NamPovertyNote() {
  return (
    <p>
      Бедность на карточке - точки 2015 года: 22,9% при черте 3,00 доллара в день и 17,4% по национальной линии. Более
      позднего обследования в этой записи нет. Линия между годами без точки не описывает.
    </p>
  )
}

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

export function DrcEnergyExtra({ country }: { country: CountryProfile }) {
  const rural = {
    id: 'electricityRuralDrc',
    label: 'Доступ к электричеству, село',
    unit: '%',
    points: [
      { year: 2021, value: 1 },
      { year: 2022, value: 1 },
      { year: 2023, value: 1 },
      { year: 2024, value: 1 },
    ],
    asOf: '2021-2024',
    sourceUrl: 'https://data.worldbank.org/indicator/EG.ELC.ACCS.RU.ZS',
  }
  return (
    <>
      <p>
        Крупного нефтяного экспорта нет. Валюта и бюджет завязаны на медь и кобальт. Нефтепродукты в 2023 году были
        первой статьёй импорта: около 9,04 млрд долларов по позиции 271000. Доля топлива во всём товарном импорте в том
        же году - 36,5%, в 2024 году - 19,0%. Доллары одной позиции и доля всего топлива - разные меры.
      </p>
      <table className="dossier__table">
        <caption>Производство INS и экспорт CTCPM. За 2025 год по кобальту они расходятся.</caption>
        <thead>
          <tr>
            <th>Ряд</th>
            <th>2024</th>
            <th>2025</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Медь, производство</td>
            <td>3,10 млн т</td>
            <td>3,41 млн т</td>
          </tr>
          <tr>
            <td>Медь, экспорт</td>
            <td>нет данных в этой ячейке</td>
            <td>около 3,40 млн т</td>
          </tr>
          <tr>
            <td>Кобальт, производство</td>
            <td>192 тыс. т</td>
            <td>201 тыс. т</td>
          </tr>
          <tr>
            <td>Кобальт, экспорт</td>
            <td>около 199 тыс. т</td>
            <td>44,3 тыс. т</td>
          </tr>
        </tbody>
      </table>
      <p>
        Гидропотенциал Инги на карточке большой, доступная мощность по адресу - нет данных. Узкое место, которое уже
        названо, - сеть SNEL и подключение рудников, не цифра «мегаватт на бумаге».
      </p>
      <SeriesCharts country={country} charts={ENERGY_CHARTS} />
      <LineChart series={rural} cite="Всемирный банк, 2024" />
      <p className="muted small">
        Источник:{' '}
        <a href="https://wits.worldbank.org/trade/comtrade/en/country/ZAR/year/2023/tradeflow/Imports/partner/ALL/product/271000">
          WITS, 2023, позиция 271000
        </a>
        . <a href="https://ins.gouv.cd/portail-statistique/mining_production">INS</a>. CTCPM, январь 2026.{' '}
        <a href="https://data.worldbank.org/indicator/EG.ELC.ACCS.ZS">Всемирный банк, доступ к электричеству</a>.
      </p>
    </>
  )
}

export function DrcAgroCharts({ country }: { country: CountryProfile }) {
  return <SeriesCharts country={country} charts={AGRO_CHARTS} />
}

export function DrcLogisticsExtra({ country }: { country: CountryProfile }) {
  const lpi = readSeries(country, 'wdi:LP.LPI.OVRL.XQ')
  const teu = readSeries(country, 'wdi:IS.SHP.GOOD.TU') ?? {
    id: 'teuDrc',
    label: 'Контейнерооборот портов, TEU',
    unit: 'TEU',
    points: [
      { year: 2018, value: 55599 },
      { year: 2019, value: 42211 },
    ],
    asOf: '2018-2019',
    sourceUrl: 'https://data.worldbank.org/indicator/IS.SHP.GOOD.TU',
  }
  return (
    <>
      <p>
        Своего сквозного выхода медь не имеет. Запад - порты Матади и Банана. Через Замбию груз идёт на Дар-эс-Салам и
        Лобито. Восточный выход - Момбаса и Дар-эс-Салам. Срока и тарифа конкретного рейса в этих рядах нет.
      </p>
      {lpi && lpi.points.length >= 2 ? (
        <LineChart series={{ ...lpi, label: 'Индекс эффективности логистики' }} cite="Всемирный банк" />
      ) : null}
      {teu && teu.points.length >= 2 ? (
        <LineChart series={{ ...teu, label: 'Контейнерооборот портов, TEU' }} cite="Всемирный банк" />
      ) : null}
      <p className="muted small">
        Источник: <a href="https://data.worldbank.org/indicator/LP.LPI.OVRL.XQ">индекс логистики</a>,{' '}
        <a href="https://data.worldbank.org/indicator/IS.SHP.GOOD.TU">контейнерооборот</a>.
      </p>
    </>
  )
}

export function DrcVtsLead() {
  return (
    <>
      <p className="eyebrow">ДР Конго · 2025</p>
      <p>
        Оценка SIPRI за 2025 год - 1 225 млн долларов. Закон 2026 года назначает на оборону 7 992 млрд франков. Это
        ассигнование, не касса и не сумма контрактов. С 20 декабря 2022 года поставки правительству не требуют
        уведомления Совета Безопасности. Эмбарго на вооружённые группы сохраняется. Денежный объём военно-технического
        сотрудничества одной цифрой не установлен.
      </p>
    </>
  )
}

export function DrcTradeLead() {
  return (
    <>
      <p className="eyebrow">ДР Конго · 2024</p>
      <p>
        В 2024 году руды и металлы - 76,5% товарного экспорта. Крупнейший покупатель в BACI - Китай, 73% суммы
        партнёров. Крупнейший поставщик импорта в том же срезе - тоже Китай, 37,6%. Товарное сальдо карточки, 3,30 млрд
        долларов при экспорте 29,90 и импорте 26,60, и национальные счета товаров и услуг, экспорт 34,60 и импорт 36,76,
        - разные охваты. Оба оставлены.
      </p>
    </>
  )
}

export function DrcPovertyNote() {
  return (
    <p>
      Бедность в записи Всемирного банка за 2020 год - одна точка: 85,3% при черте 3,00 доллара в день и 56,2% по
      национальной линии. Обследование INS за 2024 год даёт около 69% по национальной черте. Линия между разными
      обследованиями годы без точки не описывает.
    </p>
  )
}

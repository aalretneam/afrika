import type { ReactNode } from 'react'
import growthFile from '../data/nam-wdi-real-growth.json'
import { NAM_ISSUE_LABEL } from '../content/namIssue'
import { readSeries } from '../lib/observations'
import type { CountryProfile } from '../types'
import { LineChart } from './Charts'

function Source({ children }: { children: ReactNode }) {
  return <p className="muted small">Источник: {children}</p>
}

function growthSeries() {
  const rows = (growthFile.api?.[1] ?? []) as { date?: string; value?: number | null; countryiso3code?: string }[]
  return {
    id: 'realGrowthNam',
    label: 'Реальный рост ВВП',
    unit: '%',
    points: rows
      .filter((row) => row.countryiso3code === 'NAM' && row.value != null && row.date)
      .map((row) => ({ year: Number(row.date), value: row.value as number }))
      .sort((a, b) => a.year - b.year),
    asOf: '2015-2025',
    sourceUrl: growthFile.indicatorPage,
  }
}

/** Подробный выпуск: экономика и военно-техническое сотрудничество Намибии. */
export function NamEconomyBrief({ country }: { country: CountryProfile }) {
  const gdp = readSeries(country, 'gdpUsd')
  const population = readSeries(country, 'population')
  const fx = readSeries(country, 'fxUsd')
  const exports = readSeries(country, 'wdi:NE.EXP.GNFS.CD')
  const imports = readSeries(country, 'wdi:NE.IMP.GNFS.CD')
  const growth = growthSeries()

  return (
    <article className="one-pager__sheet detailed-brief__sheet nam-sheet">
      <header className="one-pager__header">
        <p className="eyebrow">Намибия · {NAM_ISSUE_LABEL}</p>
        <h1>Экономика и риски Намибии</h1>
        <p>
          Уран и алмазы дают валюту, а нефть остаётся планом. Рост выпуска, строка закона и оценка SIPRI - три разных
          наблюдения. Для компании с государственным заказчиком решают источник денег и срок оплаты, а не только темп ВВП.
        </p>
      </header>

      <section>
        <h2>Три изменения, влияющие на решение</h2>
        <table className="dossier__table">
          <thead>
            <tr>
              <th>Наблюдение</th>
              <th>Что изменилось</th>
              <th>Практическое значение</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Рост ВВП</td>
              <td>
                NSA: 3,8% в 2024 году и 1,7% в 2025-м. Всемирный банк: 3,77851718198063% и 1,73018153869818%. Первая
                публикация NSA за 2024 год называла 3,7%; поздние счета дали 3,8%.
              </td>
              <td>Не заменять одну цифру другой. Для решения смотреть год и источник.</td>
            </tr>
            <tr>
              <td>Первичный сектор</td>
              <td>
                NSA: в 2025 году первичные отрасли снизились на 7,2%, добыча и карьеры - на 9,4%, сельское хозяйство - на
                3,3%. Третичный сектор вырос на 4,2%.
              </td>
              <td>Спад добычи алмазов не равен спаду всей экономики и не равен остановке урановых рудников.</td>
            </tr>
            <tr>
              <td>Оборона и оплата</td>
              <td>
                SIPRI оценивает расходы 2025 года в 410,5 млн долларов. Закон назначает на оборону 7 535,5 млн намибийских
                долларов, поправка - 7 719,484 млн.
              </td>
              <td>Проверить бюджетную строку, выделение средств и историю погашения по отдельности.</td>
            </tr>
          </tbody>
        </table>
        <Source>
          <a href="https://nsa.org.na/statistics/product/annual-national-accounts/releases/annual-national-accounts-2025">
            NSA, 25.03.2026
          </a>
          . Всемирный банк, реальный рост, выпуск 16.12.2026. <a href="https://www.sipri.org/databases/milex">SIPRI</a>.
        </Source>
      </section>

      <section>
        <h2>Как сопоставлять цифры</h2>
        <p>
          Срез на 18 декабря 2026 года. Итог года, ассигнование закона и оценка SIPRI подписаны отдельно. Прогноз первой
          нефти около 2030 года - план, не наблюдение.
        </p>
        <p>
          Курс Всемирного банка за 2025 год: 17,8887333333333 намибийского доллара за доллар США. В тексте ниже он записан
          как 17,8887. Деление суммы закона на этот курс проверяет порядок величины и новой оценки SIPRI не создаёт.
        </p>
        {growth.points.length >= 2 ? (
          <LineChart series={growth} cite="Всемирный банк, реальный рост, 2015-2025" />
        ) : null}
        {gdp ? <LineChart series={{ ...gdp, label: 'ВВП в текущих долларах' }} cite="Всемирный банк" /> : null}
        {population ? <LineChart series={{ ...population, label: 'Население' }} cite="Всемирный банк" /> : null}
      </section>

      <section>
        <h2>Население, цены и внешний сектор</h2>
        <p>
          Перепись 24.09.2023 насчитала 3 022 401 человека. Всемирный банк за 2023 год даёт 2 963 095, за 2024 год -
          3 030 131, за 2025 год - 3 092 816. Для договора указывать, какая численность имеется в виду.
        </p>
        <p>
          Инфляция CPI Всемирного банка: 5,88% в 2023 году, 4,24% в 2024-м, 3,51% в 2025-м. Это среднегодовой ряд, не
          индекс на конец месяца.
        </p>
        <p>
          Товары и услуги в национальных счетах Всемирного банка, 2025 год: экспорт 6,737 млрд долларов, импорт 9,637
          млрд. Это не таможенный итог товаров и не BACI. NSA отдельно пишет, что дефицит товаров и услуг сжался с 64,7
          млрд намибийских долларов в 2024 году до 51,9 млрд в 2025-м.
        </p>
        {exports ? (
          <LineChart series={{ ...exports, label: 'Экспорт товаров и услуг' }} cite="Всемирный банк" />
        ) : null}
        {imports ? (
          <LineChart series={{ ...imports, label: 'Импорт товаров и услуг' }} cite="Всемирный банк" />
        ) : null}
        {fx ? <LineChart series={{ ...fx, label: 'Намибийский доллар за один доллар США' }} cite="Всемирный банк" /> : null}
        <Source>
          <a href="https://data.worldbank.org/indicator/FP.CPI.TOTL.ZG">Всемирный банк, инфляция</a>.{' '}
          <a href="https://data.worldbank.org/indicator/NE.EXP.GNFS.CD">экспорт</a>,{' '}
          <a href="https://data.worldbank.org/indicator/NE.IMP.GNFS.CD">импорт</a>. NSA, Annual National Accounts 2025.
        </Source>
      </section>

      <section>
        <h2>Энергия и нефть</h2>
        <p>
          Доступ к электричеству в 2024 году - 59,3% населения. NamPower в годовом отчёте за год до 30.06.2025 сводит
          собственную мощность в таблицу 563,5 МВт: Ruacana 347, Van Eck 120, Anixas I 22,5, Anixas II 54, Omburu 20. В
          том же отчёте шапка пишет 565 МВт. 29.09.2026 управляющий директор снова назвал 563,5 МВт. Оба числа оставлены.
        </p>
        <p>
          Van Eck: годовой отчёт говорит о минимальной нагрузке 11 МВт на блок из-за износа котлов. Заявление 29.09.2026
          говорит о надёжной работе 15 МВт на блок вместо паспортных 120 МВт станции. Это разные формулировки одной
          проблемы, не две станции.
        </p>
        <p>
          Планы расширения, не уже работающая мощность: Sores |Gaib 100 МВт, биомасса Otjikoto 40 МВт, Omburu PV II 80
          МВт. Промышленной добычи нефти нет. Первая нефть Venus около 2030 года зависит от FID, которого на дату среза
          нет.
        </p>
        <Source>
          <a href="https://www.nampower.com.na/About-Us/">NamPower</a>. Заявление MD 29.09.2026.{' '}
          <a href="https://theextractormagazine.com/2026/08/19/namibia-demands-reciprocal-commitment-as-oil-industry-moves-towards-production-witbooi/">
            Namibia Oil and Gas Conference, 19.08.2026
          </a>
          .
        </Source>
      </section>

      <section>
        <h2>Оборона в государственных расходах</h2>
        <p>
          Три величины нельзя складывать. Оценка SIPRI - военные расходы в долларах. Vote 08 Defence - ассигнование закона
          в намибийских долларах на другой период. Касса исполнения на дату среза в открытых источниках не выгружена.
        </p>
        <table className="dossier__table">
          <thead>
            <tr>
              <th>Ряд</th>
              <th>Величина</th>
              <th>Статус</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>SIPRI, 2022</td>
              <td>365,8 млн долларов</td>
              <td>Оценка. Карточка округляет до 366 млн.</td>
            </tr>
            <tr>
              <td>SIPRI, 2023</td>
              <td>338,9 млн долларов</td>
              <td>Оценка. Карточка округляет до 339 млн.</td>
            </tr>
            <tr>
              <td>SIPRI, 2024</td>
              <td>368,0 млн долларов</td>
              <td>Оценка. Карточка округляет до 368 млн.</td>
            </tr>
            <tr>
              <td>SIPRI, 2025</td>
              <td>410,5 млн долларов</td>
              <td>Оценка. Точное значение карточки 410 522 284,16.</td>
            </tr>
            <tr>
              <td>Vote 08 Defence, закон 1 of 2026</td>
              <td>7 535 500 тыс. NAD, около 421,2 млн долларов</td>
              <td>Ассигнование на год до 31.03.2027. Доллары - деление на курс 17,8887.</td>
            </tr>
            <tr>
              <td>Vote 08 Defence, поправка 3 of 2026</td>
              <td>7 719 484 тыс. NAD, около 431,5 млн долларов</td>
              <td>Gazette 9089, 09.12.2026. Прирост 183 984 тыс. NAD. Не касса.</td>
            </tr>
            <tr>
              <td>Сумма голосов закона</td>
              <td>87 928 148 тыс., затем 88 563 148 тыс. NAD</td>
              <td>Это сумма голосов, не весь расход с учётом statutory payments.</td>
            </tr>
          </tbody>
        </table>
        <p>
          Военные расходы SIPRI в платный PDF не входят. График военных расходов стоит на вкладке «ВТС». Индекс передач
          основных вооружений в доллары не переводится.
        </p>
        <Source>
          <a href="https://www.sipri.org/databases/milex">SIPRI Military Expenditure Database</a>. Appropriation Act 1 of
          2026. Appropriation Amendment Act 3 of 2026.
        </Source>
      </section>

      <section>
        <h2>Военно-техническое сотрудничество</h2>
        <p>
          Денежный объём военно-технического сотрудничества за 2022-2026 годы одной суммой по открытым публикациям не
          установлен. Карточка называет поставщиков качественно: ЮАР / SADC и выборочно Китай / Европа. Это не выгрузка
          SIPRI Arms Transfers и не сумма контрактов.
        </p>
        <p>
          Президент - Netumbo Nandi-Ndaitwah. Министр обороны и по делам ветеранов - Frans Kapofi. Министр финансов -
          Ericah Shafudah. Имя начальника сил обороны, имя российского атташе по вопросам обороны и порядок сертификата
          конечного пользователя на дату среза не найдены.
        </p>
        <p>
          Продукция военного назначения из России идёт через ФСВТС и Рособоронэкспорт. Подтверждённых новых контрактов
          2025-2026 годов в открытых источниках нет. Гражданский товар для армии требует отдельной классификации.
        </p>
        <Source>
          Кабинет, объявление 22.03.2025. <a href="https://www.sipri.org/databases/armstransfers">SIPRI, передачи вооружений</a>
          . <a href="https://www.roe.ru/about/status/">Рособоронэкспорт</a>.
        </Source>
      </section>

      <section>
        <h2>Что проверить перед решением о проекте</h2>
        <table className="dossier__table">
          <thead>
            <tr>
              <th>Вопрос</th>
              <th>Что уже известно</th>
              <th>Чего нет</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Какой рост брать</td>
              <td>NSA 1,7% и банк 1,73% за 2025 год почти совпадают.</td>
              <td>Квартальный ряд 2026 года в эту справку не входит.</td>
            </tr>
            <tr>
              <td>Есть ли нефть</td>
              <td>Добычи нет. Venus - план после FID.</td>
              <td>Дата FID и подтверждённый объём запасов в статусе producing country.</td>
            </tr>
            <tr>
              <td>Хватит ли света</td>
              <td>Доступ 59,3%. Собственная мощность NamPower около 563,5-565 МВт.</td>
              <td>Часы работы и тариф по конкретному адресу.</td>
            </tr>
            <tr>
              <td>Чем платит бюджет</td>
              <td>Есть ассигнование и поправка Vote 08.</td>
              <td>Касса и история оплаты конкретного контракта.</td>
            </tr>
          </tbody>
        </table>
      </section>
    </article>
  )
}

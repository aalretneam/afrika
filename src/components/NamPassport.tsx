import type { ReactNode } from 'react'
import { NAM_ISSUE_LABEL } from '../content/namIssue'

function Source({ children }: { children: ReactNode }) {
  return <p className="muted small">Источник: {children}</p>
}

/** Краткая справка: «Намибия за минуту». */
export function NamPassport() {
  return (
    <article className="one-pager__sheet nam-sheet">
      <header className="one-pager__header">
        <p className="eyebrow">Намибия · {NAM_ISSUE_LABEL}</p>
        <h1>Намибия за минуту</h1>
        <p>
          Валютная выручка держится на рудах, металлах и рыбе, а нефть пока не добывается. Для проекта важны три разные
          вещи: свет на конкретном адресе, курс, по которому считают контракт, и то, какая строка бюджета имеется в виду -
          оценка SIPRI или ассигнование закона.
        </p>
      </header>

      <section>
        <h2>Шесть показателей для первого решения</h2>
        <table className="dossier__table">
          <thead>
            <tr>
              <th>Показатель</th>
              <th>Значение</th>
              <th>Период и основание</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Реальный рост ВВП</td>
              <td>1,7% и 1,73%</td>
              <td>
                2025. NSA: 1,7% после 3,8% в 2024 году. Всемирный банк: 1,73018153869818%, на один знак 1,7%. За 2024 год
                банк даёт 3,77851718198063%, NSA - 3,8%.
              </td>
            </tr>
            <tr>
              <td>Номинальный ВВП</td>
              <td>269,8 млрд NAD и 15,08 млрд долларов</td>
              <td>
                2025. NSA: 269,8 млрд намибийских долларов, годом ранее 250,0 млрд. Всемирный банк в долларах: 15 080 340
                653,53. Пересчёт 269,8 млрд по курсу 17,8887 даёт около 15,082 млрд долларов. Это разные ряды.
              </td>
            </tr>
            <tr>
              <td>Население</td>
              <td>3 022 401 и 3 030 131</td>
              <td>
                Перепись 24.09.2023: 3 022 401. Всемирный банк за 2024 год: 3 030 131, за 2023 год: 2 963 095. Перепись и
                оценка банка не взаимозаменяемы.
              </td>
            </tr>
            <tr>
              <td>Доступ к электричеству</td>
              <td>59,3%</td>
              <td>2024, доля населения страны. Всемирный банк. Сельский ряд в этой справке отдельно не выгружен.</td>
            </tr>
            <tr>
              <td>Уран</td>
              <td>7 333 т U, около 12%</td>
              <td>
                2024, World Nuclear Association: третье место после Казахстана и Канады. USGS повторяет ту же тоннажность.
                Доля 2025 года в этой справке не подтверждена.
              </td>
            </tr>
            <tr>
              <td>Военные расходы</td>
              <td>411 млн долларов</td>
              <td>
                2025, оценка SIPRI: 410 522 284,16 доллара, на карточке округлено до 411 млн. Это не ассигнование закона
                на год до 31.03.2027.
              </td>
            </tr>
          </tbody>
        </table>
        <Source>
          <a href="https://nsa.org.na/statistics/product/annual-national-accounts/releases/annual-national-accounts-2025">
            NSA, Annual National Accounts 2025
          </a>
          .{' '}
          <a href="https://data.worldbank.org/indicator/NY.GDP.MKTP.KD.ZG">Всемирный банк, реальный рост</a>,{' '}
          <a href="https://data.worldbank.org/indicator/NY.GDP.MKTP.CD">ВВП</a>,{' '}
          <a href="https://data.worldbank.org/indicator/SP.POP.TOTL">население</a>,{' '}
          <a href="https://data.worldbank.org/indicator/EG.ELC.ACCS.ZS">доступ к электричеству</a>,{' '}
          <a href="https://data.worldbank.org/indicator/PA.NUS.FCRF">курс</a>.{' '}
          <a href="https://nsa.org.na/statistics/product/census-main-report/releases/namibia-population-2023-census">
            Перепись 2023
          </a>
          .{' '}
          <a href="https://world-nuclear.org/information-library/facts-and-figures/uranium-production-by-country">
            WNA, добыча урана
          </a>
          . <a href="https://www.sipri.org/databases/milex">SIPRI</a>.
        </Source>
      </section>

      <section>
        <h2>Что это означает для бизнеса</h2>
        <p>
          <strong>Сырьё.</strong> В 2024 году руды и металлы - 32,3% товарного экспорта, в 2025 году - 33,5%. Крупнейший
          покупатель экспорта в BACI 2024 - Китай, 22,8%. Крупнейший поставщик импорта - ЮАР, 39,0%.
        </p>
        <p>
          <strong>Энергия.</strong> Электричество есть у 59,3% населения. NamPower 29.09.2026 назвала собственную
          установленную мощность 563,5 МВт. Годовой отчёт той же компании рядом пишет 565 МВт. Страна часть энергии
          импортирует.
        </p>
        <p>
          <strong>Государственный заказ.</strong> Vote 08 Defence в законе 2026 года - 7 535,5 млн намибийских долларов,
          после поправки 09.12.2026 - 7 719,484 млн. По курсу 2025 года это около 421,2 и 431,5 млн долларов. Это план, не
          касса и не SIPRI.
        </p>
      </section>

      <section>
        <h2>Бюджет, оборона и военно-техническое сотрудничество</h2>
        <p>
          Оценка SIPRI за 2025 год - 410,5 млн долларов. Закон о бюджете на год до 31.03.2027 назначает на оборону
          7 535 500 тыс. намибийских долларов, поправка от 09.12.2026 - 7 719 484 тыс. Денежный объём военно-технического
          сотрудничества одной суммой не установлен. Подтверждённых контрактов Рособоронэкспорта с Намибией в 2025-2026
          годах в открытых источниках нет.
        </p>
        <Source>
          <a href="https://www.sipri.org/databases/milex">SIPRI</a>.{' '}
          <a href="https://www.lac.org.na/laws/annoSTAT/Appropriation%20Act%201%20of%202026.pdf">Appropriation Act 1 of 2026</a>
          .{' '}
          <a href="https://bazulo.com/na/gazettes/2026/9089">Government Gazette 9089, 09.12.2026</a>.
        </Source>
      </section>

      <section>
        <h2>Ограничение</h2>
        <p>
          Ни национальные счета, ни закон о бюджете не подтверждают платёжеспособность конкретного покупателя и часы
          бесперебойной работы отдельного предприятия.
        </p>
      </section>
    </article>
  )
}

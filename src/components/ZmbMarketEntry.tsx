import type { ReactNode } from 'react'
import { useLocale } from '../i18n/LocaleContext'
import { fmtShare } from '../lib/zmbDossier.mjs'
import { zambiaDossierFor, type ZambiaDossier } from '../lib/zmbDossier.ts'

const ISSUE_DATE = '2026-12-09'
const CHECKED = '9 декабря 2026'

const RU_MONTHS = [
  'января',
  'февраля',
  'марта',
  'апреля',
  'мая',
  'июня',
  'июля',
  'августа',
  'сентября',
  'октября',
  'ноября',
  'декабря',
]

function ruLongDate(iso: string) {
  const [year, month, day] = iso.split('-').map(Number)
  const name = RU_MONTHS[month - 1]
  if (!year || !name || !day) return iso
  return `${day} ${name} ${year}`
}

function shareCell(model: ZambiaDossier | null, year: number, name: string) {
  const row = model?.importShares.find((item) => item.year === year)
  return row?.cells.find((cell) => cell.name === name && cell.pct != null) ?? null
}

function yearSpan(years: number[]) {
  if (!years.length) return ''
  const min = Math.min(...years)
  const max = Math.max(...years)
  return min === max ? String(min) : `${min}–${max}`
}

function lead(model: ZambiaDossier | null) {
  const fuel = shareCell(model, 2024, 'Топливо')
  const food = shareCell(model, 2024, 'Продовольствие')
  const supplier = model?.importPartners?.rows[0]
  const trade =
    fuel?.pct != null && food?.pct != null
      ? `В 2024 году на топливо пришлось ${fmtShare(fuel.pct)}% товарного импорта, на продовольствие — ${fmtShare(food.pct)}%.`
      : 'Доли топлива и продовольствия в товарном импорте стоят на графике ниже, если ряд есть.'
  const supplierSentence = supplier
    ? ` Крупнейший поставщик в ${model?.importPartners?.year} году — ${supplier.name}, ${fmtShare(supplier.pct)}% импорта.`
    : ''
  return [
    'Своего моря у Замбии нет. Товар идёт через транзитные порты Дар-эс-Салам, Дурбан, Бейра и Лобито и коридоры North–South, Dar, Beira и Lobito. Торгового представительства России в Замбии нет. С российской стороны продавец пишет в посольство в Лусаке. С замбийской — в Министерство торговли, коммерции и промышленности и в Агентство развития Замбии.',
    `${trade}${supplierSentence} Топливо проходит лицензию Совета по регулированию энергетики. Курица и рыба — разрешение Министерства рыболовства и животноводства. Потребительский товар, в том числе пластиковый стакан, проходит таможню и сверку с перечнем обязательных стандартов.`,
    'Межправительственной комиссии по торговле посольство не называет. Открыты соглашение 1967 года об экономическом и техническом сотрудничестве и торговое соглашение 1971 года. Льгота КОМЕСА и САДК даётся товару с происхождением в стране-участнице, а не партии из России. По Африканской континентальной зоне свободной торговли Замбия тарифную льготу не предоставляет.',
  ]
}

function Bars({ rows }: { rows: { name: string; value: number; hint: string }[] }) {
  const width = 640
  const labelW = 56
  const rowH = 32
  const height = rows.length * rowH + 4
  const max = Math.max(...rows.map((row) => row.value), 1)
  const barW = width - labelW - 72
  return (
    <svg className="dossier__chart" viewBox={`0 0 ${width} ${height}`} role="img">
      {rows.map((row, index) => {
        const y = index * rowH
        const w = (row.value / max) * barW
        return (
          <g key={row.name}>
            <text x={0} y={y + 20} className="dossier__chart-label">
              {row.name}
            </text>
            <rect x={labelW} y={y + 6} width={Math.max(w, 1)} height={16} />
            <text x={labelW + w + 8} y={y + 20} className="dossier__chart-value">
              {row.hint}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

function Source({ children }: { children: ReactNode }) {
  return (
    <p className="muted small">
      Источник: {children} Проверено {CHECKED}.
    </p>
  )
}

function Lead({ model }: { model: ZambiaDossier | null }) {
  return (
    <>
      {lead(model).map((paragraph) => (
        <p key={paragraph.slice(0, 48)}>{paragraph}</p>
      ))}
    </>
  )
}

export function ZambiaMarketEntrySample({ iso3 }: { iso3: string }) {
  if (iso3 !== 'ZMB') return null
  const model = zambiaDossierFor(iso3)
  return (
    <section className="dossier-card" data-market-entry="card">
      <p className="eyebrow">Замбия · {ruLongDate(ISSUE_DATE)}</p>
      <h3>Замбия: как продавцу войти на рынок</h3>
      <Lead model={model} />
    </section>
  )
}

export function ZmbMarketEntry({
  iso3,
  preview = false,
  onClosePreview,
  onPrint,
}: {
  iso3: string
  preview?: boolean
  onClosePreview?: () => void
  onPrint?: () => void
}) {
  const { t } = useLocale()
  if (iso3 !== 'ZMB') return null
  const model = zambiaDossierFor(iso3)
  const fuelRows = (model?.importShares ?? [])
    .map((year) => {
      const cell = year.cells.find((item) => item.name === 'Топливо')
      return cell?.pct == null ? null : { name: String(year.year), value: cell.pct, hint: `${fmtShare(cell.pct)}%` }
    })
    .filter((row): row is { name: string; value: number; hint: string } => row != null)
  const foodRows = (model?.importShares ?? [])
    .map((year) => {
      const cell = year.cells.find((item) => item.name === 'Продовольствие')
      return cell?.pct == null ? null : { name: String(year.year), value: cell.pct, hint: `${fmtShare(cell.pct)}%` }
    })
    .filter((row): row is { name: string; value: number; hint: string } => row != null)
  const importSpan = yearSpan(fuelRows.map((row) => Number(row.name)))

  return (
    <div className={`dossier dossier--market${preview ? ' dossier--preview' : ''}`} data-print-root data-market-entry="issue">
      {preview ? (
        <div className="one-pager__toolbar no-print">
          <p className="muted small">Замбия: как продавцу войти на рынок</p>
          <div className="one-pager__toolbar-actions">
            <button type="button" className="btn" onClick={onPrint}>
              {t('printPdf')}
            </button>
            <button type="button" className="btn btn--ghost" onClick={onClosePreview}>
              {t('close')}
            </button>
          </div>
        </div>
      ) : null}

      <article className="dossier__sheet">
        <header className="dossier__section">
          <p className="eyebrow">Замбия · {ruLongDate(ISSUE_DATE)}</p>
          <h1>Замбия: как продавцу войти на рынок</h1>
          <Lead model={model} />
        </header>

        <section className="dossier__section dossier__break">
          <h2>К кому обращаться</h2>
          <p>
            Посольство Российской Федерации в Лусаке — рабочий адрес для продавца из России. Plot 6407, Diplomatic
            Triangle, Long Acres, P.O. Box 32355, Lusaka. Телефон +260 211 252 183 и +260 211 252 120. Почта
            rusembzambia@mid.ru. Понедельник–четверг 8:30–17:30, перерыв 12:00–13:30, пятница 8:30–14:00. Линия +260
            974 216 672 на той же странице помечена как круглосуточная и только для чрезвычайной ситуации.
          </p>
          <p>
            Посольство Замбии в Москве: 129110, проспект Мира, дом 52а. Телефоны +7 495 688-50-01, +7 495 688-50-83 и
            +7 495 688-50-92. Почта на открытых карточках не сходится к одному адресу, поэтому здесь её нет.
          </p>
          <p>
            Агентство развития Замбии (Zambia Development Agency) сидит при Министерстве торговли, коммерции и
            промышленности и ведёт торговлю и инвестиции. Investment House, Nasser Road, Lusaka. Почта
            info@zda.org.zm. Телефон +260 211 220177. Переписку страница просит адресовать генеральному директору.
          </p>
          <p>
            Палата торговли и промышленности Замбии (Zambia Chamber of Commerce and Industry) собирает частные
            компании. Financial Services Lane, Showgrounds, Lusaka. Телефон +260 211 253 007. Почта
            secretariat@zacci.co.zm.
          </p>
          <p>
            Africa Global Logistics на своей странице по Замбии описывает коридоры, ответственное хранение и
            таможенную очистку и даёт почту продаж ZM002-sales.aglzambia@aglgroup.com. Лусакский телефон и улица офиса
            на этой странице не стоят: внизу указан адрес группы во Франции, 33 quai de Dion Bouton, 92800 Puteaux.
          </p>
          <Source>
            Посольство России —{' '}
            <a href="https://zambia.mid.ru/ru/embassy/contacts/">zambia.mid.ru/ru/embassy/contacts</a>. Посольство
            Замбии в Москве — <a href="https://www.mid.ru/en/maps/zm/">mid.ru/en/maps/zm</a>. ZDA —{' '}
            <a href="https://zda.org.zm/contact-us/">zda.org.zm/contact-us</a>. Палата —{' '}
            <a href="https://zambiachamber.org/">zambiachamber.org</a>. AGL —{' '}
            <a href="https://www.aglgroup.com/en/transport-logistique-afrique/zambie">aglgroup.com, страница Замбии</a>.
          </Source>
        </section>

        <section className="dossier__section dossier__break">
          <h2>Договоры и кто их применяет</h2>
          <p>
            На странице посольства о торговле названы два инструмента. В мае 1967 года подписано межправительственное
            соглашение об экономическом и техническом сотрудничестве. Торговое соглашение 1971 года задало режим
            наибольшего благоприятствования между СССР и Замбией. Той же страницей товарооборот 2021 года указан в 20,2
            млн долларов, и там же сказано, что на 2023 год это была наиболее актуальная открытая цифра.
          </p>
          <p>
            Комиссии по торговле на этой странице нет. Перечень торговых представительств России, в редакции по 3
            августа 2026 года, Замбию не содержит. ЮАР в перечне есть, Замбии нет, и страница не поручает торгпредству
            в Претории вести Замбию. Практический офис с российской стороны — посольство в Лусаке. С замбийской —
            министерство торговли и ZDA, а ставку на границе применяет Налоговая служба Замбии.
          </p>
          <p>
            Министерство торговли, коммерции и промышленности: New Government Complex, 8–10-й этажи, Nasser Road, P.O.
            Box 31968, Lusaka. Почта info@mcti.gov.zm. Телефон на странице министерства +260 211 223617, факс +260 211
            226984. Торговый портал того же министерства даёт коммутатор +260 211 228301/9 и ту же почту.
          </p>
          <p>
            Замбия — первоначальный член ВТО с 1 января 1995 года и даёт режим наибольшего благоприятствования всем
            партнёрам. Она участник зоны свободной торговли КОМЕСА и предоставляет беспошлинный и бесквотовый режим
            происходящим товарам других участников этой зоны. Таможенный союз КОМЕСА объявлен в 2009 году и не
            работает. Протокол САДК о торговле подписан в 1996 году и изменён в 2010 году. Трёхстороннюю зону
            КОМЕСА, Восточноафриканского сообщества и САДК Замбия ратифицировала до вступления её в силу 25 июля 2024
            года. В феврале 2025 года Замбия
            опубликовала предварительный перечень уступок по Африканской континентальной зоне свободной торговли и
            тарифных преференций по ней не предоставляет. Для наименее развитой страны срок снижения пошлин заканчивается
            в 2030 году.
          </p>
          <p>
            Секретариат КОМЕСА стоит в Лусаке, Ben Bella Road. Телефоны на главной странице: +260 211 229725–31 и +260
            211 428500. Почта info@comesa.int, почтовый ящик 30051 — в стратегии коммуникаций секретариата на 2022–2025
            годы. Это офис, который держит правила происхождения КОМЕСА. Отдельного телефона секретариата САДК в Лусаке
            нет: режим в стране применяют министерство торговли и таможня.
          </p>
          <p>
            Соглашения о мирном атоме и о военно-техническом сотрудничестве, которые называет обзор РИА Новости от 17
            июня 2023 года, партию топлива, курицы, рыбы или стакана не оформляют.
          </p>
          <Source>
            Торговля с Россией —{' '}
            <a href="https://zambia.mid.ru/ru/countries/bilateral-relations/trade-economic-cooperation/">
              страница посольства
            </a>
            . Перечень торгпредств —{' '}
            <a href="https://base.garant.ru/12140752/f7ee959fd36b5699076b35abf4f52c5c/">постановление № 401, приложение</a>
            . Министерство — <a href="https://www.mcti.gov.zm/?page_id=5388">mcti.gov.zm</a> и{' '}
            <a href="https://www.zambiatradeportal.gov.zm/index.php?r=site%2Fcontact">торговый портал</a>. ВТО —{' '}
            <a href="https://www.wto.org/english/thewto_e/countries_e/zambia_e.htm">карточка члена</a> и обзор{' '}
            <a href="https://www.wto.org/english/tratop_e/tpr_e/s474_e.pdf">WT/TPR/S/474 от 19 августа 2025 года</a>.
            КОМЕСА — <a href="https://www.comesa.int/">comesa.int</a> и{' '}
            <a href="https://www.comesa.int/wp-content/uploads/2024/01/COMESA-Communication-Strategy-2022-2025-EN.pdf">
              стратегия 2022–2025
            </a>
            . Обзор договоров — <a href="https://ria.ru/20230617/diplomatiya-1878796264.html">РИА Новости, 17 июня 2023</a>.
          </Source>
        </section>

        <section className="dossier__section dossier__break">
          <h2>Таможня, стандарты и коридоры</h2>
          <p>
            Таможня — Налоговая служба Замбии (Zambia Revenue Authority). Revenue House, Plot No 1704, Kalambo Road /
            Villa Elizabetha, Lusaka, P.O. Box 35710. Телефоны головного офиса +260 211 382831 и +260 211 382819.
            Служба клиентов: advice@zra.org.zm, телефон 4111.
          </p>
          <p>
            Стандарты пишет Бюро стандартов Замбии (Zambia Bureau of Standards). Головной офис: Lechwe House, Freedom
            Way, Lusaka, P.O. Box 31302. Телефон +260 211 231 987. Почта info@zabs.org.zm. Обязательные стандарты
            проверяет Агентство обязательных стандартов (Zambia Compulsory Standards Agency), Plot No. 5032, Sefalana
            House, Great North Road, P.O. Box 30312, Lusaka. Почта info@zcsa.org.zm на странице одна. Телефон в шапке
            страницы +260 211 224 900, внизу страницы телефон указан как +260 211 252 544, а +260 211 224 900 подписан
            факсом.
          </p>
          <p>
            Порты и коридоры ниже — те, что уже стоят в карточке Замбии. Транзитные порты: Дар-эс-Салам, Дурбан, Бейра,
            Лобито. Коридоры: North–South, Dar, Beira, Lobito. Железная дорога в тех же данных: TAZARA и стыковки к ЮАР
            и Мозамбику. Последний индекс эффективности логистики в карточке — 2,53 балла за 2018 год. Это одна точка,
            графика по ней нет.
          </p>
          {fuelRows.length && foodRows.length ? (
            <>
              <p>Доли топлива и продовольствия в товарном импорте за {importSpan}.</p>
              <div className="dossier__charts">
                <figure>
                  <figcaption>Топливо в товарном импорте, %.</figcaption>
                  <Bars rows={fuelRows} />
                </figure>
                <figure>
                  <figcaption>Продовольствие в товарном импорте, %.</figcaption>
                  <Bars rows={foodRows} />
                </figure>
              </div>
            </>
          ) : null}
          <Source>
            ZRA — <a href="https://www.zra.org.zm/contact-us/">zra.org.zm/contact-us</a>. ZABS —{' '}
            <a href="https://www.zabs.org.zm/contact">zabs.org.zm/contact</a>. ZCSA —{' '}
            <a href="https://www.zcsa.org.zm/index.php/contact-us/">zcsa.org.zm, контакты</a>. Коридоры — карточка
            Замбии, источник в данных <a href="https://www.afdb.org/">afdb.org</a>. Индекс логистики —{' '}
            <a href="https://data.worldbank.org/indicator/LP.LPI.OVRL.XQ">World Bank, LPI</a>. Доли импорта —{' '}
            <a href="https://data.worldbank.org/indicator/TM.VAL.FUEL.ZS.UN">топливо</a> и{' '}
            <a href="https://data.worldbank.org/indicator/TM.VAL.FOOD.ZS.UN">продовольствие</a>, World Development
            Indicators, по данным UN Comtrade{importSpan ? `, ${importSpan}` : ''}.
          </Source>
        </section>

        <section className="dossier__section dossier__break">
          <h2>Топливо, продовольствие, потребительский товар</h2>
          <p>
            Топливо. Покупатель — предприятие с лицензией Совета по регулированию энергетики, не полка магазина.
            Торговый портал описывает ввоз нефтяного сырья: без лицензии по Energy Regulation Act, 2019 предприятие не
            работает. На той же процедуре сбор за заявление — 0,01% инвестиций, лицензионный сбор — 0,7% оборота.
            Карточка регулятора: Plot No 9330, Off Alick Nkhata Road, P.O. Box 37631, Lusaka. Телефон +260 211
            258844–49. Факс +260 211 258852. Почта erb@erb.org.zm. Физически партия идёт теми же коридорами: своего
            моря нет. Публичного списка лицензиатов с телефонами нет.
          </p>
          <p>
            Продовольствие. Курица входит в меру портала на животных и продукты животного происхождения. Заявление
            подают в департамент маркетинга рыболовства и животноводства, санитарное разрешение даёт ветеринарная
            служба, затем выдаётся разрешение на контроль товаров. Для коммерческой партии птицы до 100 000 голов
            портал указывает 250 квач и срок 6 недель. Рыба названа в форме Application for a Fisheries and Livestock
            Import Permit того же министерства. Отдельная строка портала «Import Permits (Fishery and Livestock
            related)» — 52,50 квачи и 30 дней. Отдельного телефона только рыбного стола на этих страницах нет. Адрес и
            почта министерства на процедуре: Permanent Secretary, Ministry of Fisheries and Livestock, Mulungushi
            House, P.O. Box 50060, Lusaka, info@mfl.gov.zm. Холодильная цепь — те же коридоры и срок годности.
            Отдельного ряда по холоду в данных нет, графика холода нет.
          </p>
          <p>
            Потребительский товар. Пластиковый стакан не проходит лицензию ERB и ветеринарное разрешение. Его встречает
            ZRA. Если позиция есть в обязательном перечне, её смотрит ZCSA: агентство ведёт контроль качества импорта,
            а в ответах на вопросы пишет, что товар можно предварительно предъявить ZCSA до прибытия. Входит ли стакан
            в перечень, страница контактов не говорит. Резина и пластик названы отраслью в бланке членства Ассоциации
            производителей Замбии. Отдельной ассоциации пластиковой посуды в открытых контактах нет. Ассоциация
            производителей: Plot No. 22, Mapompo Road, Olympia Park Extension, Lusaka; P.O. Box 424, P/Bag E891, Manda
            Hill Centre. Телефон +260 211 253696, факс +260 211 253693, почта info@zam.co.zm.
          </p>
          <Source>
            Лицензия на сырьё —{' '}
            <a href="https://www.zambiatradeportal.gov.zm/index.php?id=77&r=searchProcedure/view1">
              процедура портала
            </a>
            . Карточка ERB —{' '}
            <a href="https://offgrid.gov.zm/en/Directory/Details/146458dd-40bf-45f9-acad-fd6b2465f69e">
              каталог offgrid.gov.zm
            </a>
            . Животные и продукты —{' '}
            <a href="https://zambiatradeportal.gov.zm/index.php?id=116&r=searchProcedure/view1">процедура портала</a>.
            Форма на рыбу и скот —{' '}
            <a href="https://www.zambiatradeportal.gov.zm/kcfinder/upload/files/MINISTRY%20OF%20FISHERIES%20AND%20LIVESTOCK%20IMPORT%20PERMIT.pdf">
              бланк министерства
            </a>
            . Предварительная проверка ZCSA — <a href="https://www.zcsa.org.zm/index.php/faqs/">ответы ZCSA</a>.
            Ассоциация производителей —{' '}
            <a href="http://zam.co.zm/wp-content/uploads/2025/07/ZAM_Membership_Form_15_07_2025.pdf">
              бланк членства от 15 июля 2025 года
            </a>
            .
          </Source>
        </section>

        <section className="dossier__section dossier__break">
          <h2>Как найти покупателя</h2>
          <p>
            Государственная дверь для знакомства с местной компанией — ZDA: в профиле сельского хозяйства агентство
            само пишет, что сопровождает деловые связки. Частная дверь — палата, контакты выше. Очная встреча —
            Международная торговая ярмарка Замбии в Ндоле. Plot No. 2735 Liberia Road, Industrial Area, P.O. Box 71058,
            Ndola. Телефоны +260 953 563812 и +260 950 676183. Почта marketing@zitf.org.zm. Своя страница ярмарки
            называет ежегодную ярмарку в Ндоле в первую неделю июля.
          </p>
          <p>
            Государственный покупатель сидит в электронной системе закупок Управления государственных закупок. Общие
            вопросы: телефон 0211 377 400, почта info@zppa.org.zm. Стол системы: 0211 377 415 и 0211 377 416, почта
            egphelp@zppa.org.zm, WhatsApp +260 767 671 355. Часы стола на главной странице управления: понедельник–
            пятница 08:00–13:00 и 14:00–16:00.
          </p>
          <p>
            По топливу покупателя ищут среди лицензиатов ERB, а не на ярмарке. По курице и рыбе открытый контакт
            отраслевого объединения, который удалось сверить по файлу, — Союз фермеров Замбии в приложении профиля ZDA
            за 2024 год: Showgrounds, P.O. Box 30395, Lusaka, телефон +260 211 223222, факс +260 211 222736, почта
            znfu@zamnet.zm. Сайт Ассоциации птицеводов 9 декабря 2026 не открылся, её телефон здесь не приводится. По
            стакану и другому готовому товару покупателя ищут через ассоциацию производителей, палату и ярмарку в
            Ндоле. Единого опубликованного списка розничных сетей с телефонами нет.
          </p>
          <Source>
            Ярмарка — <a href="https://www.zitf.org.zm/contact-us/">zitf.org.zm/contact-us</a> и{' '}
            <a href="https://www.zitf.org.zm/about/">страница о ярмарке</a>. Закупки —{' '}
            <a href="https://www.zppa.org.zm/contact-us">zppa.org.zm/contact-us</a> и{' '}
            <a href="https://www.zppa.org.zm/">часы стола</a>. Союз фермеров —{' '}
            <a href="https://www.zda.org.zm/wp-content/uploads/2024/09/ZDA-Agriculture-Sector-Profile-2024-Final.pdf">
              профиль сельского хозяйства ZDA, 2024, приложение IV
            </a>
            . Связки ZDA — тот же профиль, раздел о неналоговых мерах.
          </Source>
        </section>

        <section className="dossier__section dossier__break">
          <h2>Выводы</h2>
          <ol className="dossier__conclusions">
            <li>
              Письмо из России идёт в посольство в Лусаке. Торгпредства и комиссии по торговле в открытых перечнях нет.
              На месте продавца встречают министерство торговли, ZDA и палата.
            </li>
            <li>
              Партия из России не получает льготу КОМЕСА, САДК или континентальной зоны. Льгота КОМЕСА и САДК — у
              товара с происхождением в стране-участнице. Континентальную льготу Замбия не предоставляет.
            </li>
            <li>
              Коридор один: Дар-эс-Салам, Дурбан, Бейра, Лобито. Дальше канал расходится. Топливо держит лицензия ERB.
              Курица и рыба — разрешение министерства рыболовства и животноводства. Стакан — таможня и, если позиция в
              перечне, ZCSA.
            </li>
            <li>
              Покупателя на открытом рынке ищут через ZDA, палату и ярмарку в Ндоле. Государственного покупателя — через
              стол электронных закупок. По топливу — через лицензиата ERB.
            </li>
          </ol>
          <h2>Оговорки</h2>
          <ul>
            <li>Торгового представительства России в Замбии в перечне нет. Телефон торгпредства не приводится.</li>
            <li>Межправительственная комиссия по торговле на странице посольства не названа. Её почта не приводится.</li>
            <li>
              РИА Новости пишет, что действует Замбийско-российский деловой совет и что в августе 2022 года «Деловая
              Россия» подписала меморандум с торгово-промышленной палатой Замбии. Телефона и почты совета или
              совместного офиса в этом тексте нет.
            </li>
            <li>Почта посольства Замбии в Москве в выпуск не поставлена: открытые карточки её не сводят к одному адресу.</li>
            <li>У Africa Global Logistics на странице Замбии нет лусакского телефона и улицы.</li>
            <li>
              Именной таможенный агент с открытым телефоном не включён. Лицензию агента выдаёт таможня, отдельный список
              агентов с телефонами в выпуск не вошёл.
            </li>
            <li>
              На странице ZABS рядом с головным телефоном стоят ведомственные мобильные подряд. В выпуск взят телефон
              головного офиса.
            </li>
            <li>У ZCSA шапка и низ одной страницы дают разные телефоны. Оба выписаны так, как стоят на странице.</li>
            <li>Сайт Ассоциации птицеводов не открылся. Её телефон не включён.</li>
            <li>Отдельный телефон департамента рыболовства не найден.</li>
            <li>Список лицензиатов ERB с телефонами не включён.</li>
            <li>Отдельной ассоциации пластиковой посуды в открытых контактах нет.</li>
            <li>Индекс логистики — одна точка за 2018 год. Графика по ней нет. Холодовой цепи в рядах нет.</li>
          </ul>
          <h2>Источники</h2>
          <ul className="dossier__sources">
            <li>
              Посольство России в Лусаке, контакты:{' '}
              <a href="https://zambia.mid.ru/ru/embassy/contacts/">https://zambia.mid.ru/ru/embassy/contacts/</a>.{' '}
              {CHECKED}.
            </li>
            <li>
              Посольство России, торгово-экономические отношения:{' '}
              <a href="https://zambia.mid.ru/ru/countries/bilateral-relations/trade-economic-cooperation/">
                https://zambia.mid.ru/ru/countries/bilateral-relations/trade-economic-cooperation/
              </a>
              . {CHECKED}.
            </li>
            <li>
              Перечень торговых представительств, приложение к постановлению Правительства от 27 июня 2005 г. № 401:{' '}
              <a href="https://base.garant.ru/12140752/f7ee959fd36b5699076b35abf4f52c5c/">
                https://base.garant.ru/12140752/f7ee959fd36b5699076b35abf4f52c5c/
              </a>
              . {CHECKED}.
            </li>
            <li>
              Посольство Замбии в Москве, карточка МИД России:{' '}
              <a href="https://www.mid.ru/en/maps/zm/">https://www.mid.ru/en/maps/zm/</a>. {CHECKED}.
            </li>
            <li>
              РИА Новости, межгосударственные отношения, 17 июня 2023:{' '}
              <a href="https://ria.ru/20230617/diplomatiya-1878796264.html">
                https://ria.ru/20230617/diplomatiya-1878796264.html
              </a>
              . {CHECKED}.
            </li>
            <li>
              ZDA, контакты: <a href="https://zda.org.zm/contact-us/">https://zda.org.zm/contact-us/</a>. {CHECKED}.
            </li>
            <li>
              ZDA, профиль сельского хозяйства, 2024:{' '}
              <a href="https://www.zda.org.zm/wp-content/uploads/2024/09/ZDA-Agriculture-Sector-Profile-2024-Final.pdf">
                https://www.zda.org.zm/wp-content/uploads/2024/09/ZDA-Agriculture-Sector-Profile-2024-Final.pdf
              </a>
              . {CHECKED}.
            </li>
            <li>
              Палата: <a href="https://zambiachamber.org/">https://zambiachamber.org/</a>. {CHECKED}.
            </li>
            <li>
              Africa Global Logistics, Замбия:{' '}
              <a href="https://www.aglgroup.com/en/transport-logistique-afrique/zambie">
                https://www.aglgroup.com/en/transport-logistique-afrique/zambie
              </a>
              . {CHECKED}.
            </li>
            <li>
              Министерство торговли: <a href="https://www.mcti.gov.zm/?page_id=5388">https://www.mcti.gov.zm/?page_id=5388</a>.{' '}
              {CHECKED}.
            </li>
            <li>
              Торговый портал, контакты министерства:{' '}
              <a href="https://www.zambiatradeportal.gov.zm/index.php?r=site%2Fcontact">
                https://www.zambiatradeportal.gov.zm/index.php?r=site%2Fcontact
              </a>
              . {CHECKED}.
            </li>
            <li>
              ВТО, членство:{' '}
              <a href="https://www.wto.org/english/thewto_e/countries_e/zambia_e.htm">
                https://www.wto.org/english/thewto_e/countries_e/zambia_e.htm
              </a>
              . {CHECKED}.
            </li>
            <li>
              ВТО, обзор торговой политики WT/TPR/S/474, 19 августа 2025:{' '}
              <a href="https://www.wto.org/english/tratop_e/tpr_e/s474_e.pdf">
                https://www.wto.org/english/tratop_e/tpr_e/s474_e.pdf
              </a>
              . {CHECKED}.
            </li>
            <li>
              КОМЕСА: <a href="https://www.comesa.int/">https://www.comesa.int/</a> и{' '}
              <a href="https://www.comesa.int/wp-content/uploads/2024/01/COMESA-Communication-Strategy-2022-2025-EN.pdf">
                стратегия коммуникаций 2022–2025
              </a>
              . {CHECKED}.
            </li>
            <li>
              ZRA: <a href="https://www.zra.org.zm/contact-us/">https://www.zra.org.zm/contact-us/</a>. {CHECKED}.
            </li>
            <li>
              ZABS: <a href="https://www.zabs.org.zm/contact">https://www.zabs.org.zm/contact</a>. {CHECKED}.
            </li>
            <li>
              ZCSA, контакты:{' '}
              <a href="https://www.zcsa.org.zm/index.php/contact-us/">https://www.zcsa.org.zm/index.php/contact-us/</a>.{' '}
              {CHECKED}.
            </li>
            <li>
              ZCSA, ответы: <a href="https://www.zcsa.org.zm/index.php/faqs/">https://www.zcsa.org.zm/index.php/faqs/</a>.{' '}
              {CHECKED}.
            </li>
            <li>
              Коридоры в карточке Замбии, указанный источник <a href="https://www.afdb.org/">https://www.afdb.org/</a>.{' '}
              {CHECKED}.
            </li>
            <li>
              Индекс логистики:{' '}
              <a href="https://data.worldbank.org/indicator/LP.LPI.OVRL.XQ">
                https://data.worldbank.org/indicator/LP.LPI.OVRL.XQ
              </a>
              . {CHECKED}.
            </li>
            <li>
              Доли топлива и продовольствия в товарном импорте:{' '}
              <a href="https://data.worldbank.org/indicator/TM.VAL.FUEL.ZS.UN">
                https://data.worldbank.org/indicator/TM.VAL.FUEL.ZS.UN
              </a>{' '}
              и{' '}
              <a href="https://data.worldbank.org/indicator/TM.VAL.FOOD.ZS.UN">
                https://data.worldbank.org/indicator/TM.VAL.FOOD.ZS.UN
              </a>
              . {CHECKED}.
            </li>
            <li>
              Ввоз нефтяного сырья:{' '}
              <a href="https://www.zambiatradeportal.gov.zm/index.php?id=77&r=searchProcedure/view1">
                https://www.zambiatradeportal.gov.zm/index.php?id=77&r=searchProcedure/view1
              </a>
              . {CHECKED}.
            </li>
            <li>
              ERB:{' '}
              <a href="https://offgrid.gov.zm/en/Directory/Details/146458dd-40bf-45f9-acad-fd6b2465f69e">
                https://offgrid.gov.zm/en/Directory/Details/146458dd-40bf-45f9-acad-fd6b2465f69e
              </a>
              . {CHECKED}.
            </li>
            <li>
              Ввоз животных и продуктов:{' '}
              <a href="https://zambiatradeportal.gov.zm/index.php?id=116&r=searchProcedure/view1">
                https://zambiatradeportal.gov.zm/index.php?id=116&r=searchProcedure/view1
              </a>
              . {CHECKED}.
            </li>
            <li>
              Бланк разрешения на ввоз рыболовства и животноводства:{' '}
              <a href="https://www.zambiatradeportal.gov.zm/kcfinder/upload/files/MINISTRY%20OF%20FISHERIES%20AND%20LIVESTOCK%20IMPORT%20PERMIT.pdf">
                бланк на торговом портале
              </a>
              . {CHECKED}.
            </li>
            <li>
              Ассоциация производителей, бланк от 15 июля 2025:{' '}
              <a href="http://zam.co.zm/wp-content/uploads/2025/07/ZAM_Membership_Form_15_07_2025.pdf">
                http://zam.co.zm/wp-content/uploads/2025/07/ZAM_Membership_Form_15_07_2025.pdf
              </a>
              . {CHECKED}.
            </li>
            <li>
              Ярмарка в Ндоле: <a href="https://www.zitf.org.zm/contact-us/">https://www.zitf.org.zm/contact-us/</a> и{' '}
              <a href="https://www.zitf.org.zm/about/">https://www.zitf.org.zm/about/</a>. {CHECKED}.
            </li>
            <li>
              Управление закупок: <a href="https://www.zppa.org.zm/contact-us">https://www.zppa.org.zm/contact-us</a> и{' '}
              <a href="https://www.zppa.org.zm/">https://www.zppa.org.zm/</a>. {CHECKED}.
            </li>
          </ul>
        </section>
      </article>
    </div>
  )
}

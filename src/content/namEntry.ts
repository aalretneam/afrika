/**
 * Гражданская механика ввоза в Намибию. Срез 18.12.2026.
 * Выпуск «Ввоз товаров» по ВТС сохраняется отдельно и этим текстом не заменяется.
 * Ставки пошлины по кодам HS в eTariff на дату среза не сняты.
 */
export type EntryStep = {
  title: string
  detail: string
}

export type CorridorRow = {
  corridor: string
  port: string
  border: string
  note: string
}

export const namEntryAsOf = '2026-12-18'

export const namEntryLead =
  'Ниже - гражданский ввоз товаров в Намибию. Раздел ВТС в справке «Ввоз товаров» остаётся отдельным. Ставки пошлины по кодам 401110, 841370, 842121, 841850 и 843780 нужно снять в eTariff NamRA или у брокера: на дату среза они не выгружены. Курс Всемирного банка: 17,8887 намибийского доллара за доллар США в 2025 году.'

export const namEntrySteps: EntryStep[] = [
  {
    title: 'Таможня NamRA',
    detail:
      'Оформление ведёт Namibia Revenue Agency. Декларации - в ASYCUDA World. Тарифный поиск - etariff.namra.org.na. Пошлина зависит от кода HS, происхождения и льгот SACU. Точные ставки по пяти нишам - нет данных.',
  },
  {
    title: 'НДС на импорт',
    detail:
      'Памятка NamRA: импортный НДС считают как 15% после надбавки 10% к стоимости FOB, что равно 16,5% от FOB. Закон о НДС требует брать большую из двух величин: FOB с надбавкой 10% или рыночную стоимость. Стандартная ставка НДС внутри страны - 15%.',
  },
  {
    title: 'Разрешения на ввоз',
    detail:
      'Для товаров с неавтоматической лицензией разрешение выдаёт профильное министерство. Порядок описан на Namibia Trade Information Portal. Рабочий адрес портала разрешений в справочнике записан неоднозначно - его нужно сверить перед подачей. Перечень товаров, которым нужна лицензия именно по пяти нишам, - нет данных.',
  },
  {
    title: 'Регистрация компании',
    detail:
      'Регистрацию предприятия ведёт BIPA. Сопровождение инвестора - NIPDB. Для участия в госзакупке обычно нужно местное юрлицо или партнёр. Требование конкретной закупки смотрят в извещении.',
  },
  {
    title: 'Госзакупки',
    detail:
      'Портал eprocurement.gov.na публикует планы, извещения и итоги. Электронная подача заявок на дату оценки MAPS не была полной. Портовые закупки Namport публикует отдельно на namport.com.na/procurement.',
  },
]

export const namCorridors: CorridorRow[] = [
  {
    corridor: 'Уолфиш-Бей - Виндхук',
    port: 'Уолфиш-Бей',
    border: 'Морской вход',
    note: 'Главный контейнерный вход. В 2025/26 году Namport обработала 365 190 TEU. Контейнерный терминал с 01.11.2024 работает по концессии Terminal Investments Namibia. Ставки фрахта 2026 года - нет данных.',
  },
  {
    corridor: 'Людериц',
    port: 'Людериц',
    border: 'Морской вход на юге',
    note: 'Второй порт Namport. Namport готовит базу снабжения для морских нефтегазовых операций. Срок ввода базы - план, не факт.',
  },
  {
    corridor: 'ЮАР - Намибия по суше',
    port: 'Дурбан или Кейптаун, затем граница',
    border: 'Наземные переходы с ЮАР',
    note: 'Крупный канал ввоза по оценке Comtrade - ЮАР. Сроки и ставки конкретного рейса в открытых источниках не найдены.',
  },
  {
    corridor: 'Транзит в Замбию и ДР Конго',
    port: 'Уолфиш-Бей',
    border: 'Коридоры на север и северо-восток',
    note: 'Namport отдельно считает трансграничный груз: 1,96 млн т в 2025/26 году, снижение к предыдущему году. Это оборот порта, не ставка коридора.',
  },
]

export const namEntrySources = [
  { label: 'NamRA', url: 'https://www.namra.org.na/' },
  { label: 'NamRA eTariff', url: 'https://etariff.namra.org.na/' },
  {
    label: 'NamRA · памятка по импортному НДС',
    url: 'https://www.namra.org.na/documents/cms/uploaded/ordering-goods-from-abroad-start-with-the-right-information-6cd8cab4c0.pdf',
  },
  { label: 'Namibia Trade Information Portal', url: 'https://namibiatradeportal.gov.na/' },
  { label: 'eProcurement', url: 'https://eprocurement.gov.na/' },
  { label: 'Namport · закупки', url: 'https://www.namport.com.na/procurement' },
  { label: 'BIPA', url: 'https://www.bipa.na/' },
  { label: 'NIPDB', url: 'https://www.nipdb.com/' },
]

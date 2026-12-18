/** Тендерные площадки Намибии. Срез 18.12.2026. */
export type NamPortal = {
  id: string
  name: string
  url: string
  detail: string
}

export const namPortals: NamPortal[] = [
  {
    id: 'nam-portal-egp',
    name: 'Портал госзакупок eProcurement',
    url: 'https://eprocurement.gov.na/',
    detail:
      'Публикация планов, извещений и итогов. С 01.04.2022 портал обязателен для публикации. Электронная подача заявок на дату оценки MAPS не была полной.',
  },
  {
    id: 'nam-portal-namra',
    name: 'NamRA - таможня и налоги',
    url: 'https://www.namra.org.na/',
    detail: 'Декларации в ASYCUDA World, налоги в ITAS. Тариф - etariff.namra.org.na.',
  },
  {
    id: 'nam-portal-tariff',
    name: 'NamRA eTariff',
    url: 'https://etariff.namra.org.na/',
    detail: 'Поиск кода HS и оценка пошлины. Ставка зависит от кода, происхождения и льгот SACU.',
  },
  {
    id: 'nam-portal-imex',
    name: 'Разрешения на ввоз и вывоз MIT',
    url: 'https://imex.mit.gov.na/',
    detail:
      'Для товаров с неавтоматической лицензией разрешение выдаёт профильное министерство. Порядок описан на торговом портале. Рабочий адрес системы разрешений на дату среза отдельно не сверен.',
  },
  {
    id: 'nam-portal-trade',
    name: 'Namibia Trade Information Portal',
    url: 'https://namibiatradeportal.gov.na/',
    detail: 'Порядок автоматического и разрешительного ввоза, перечень ограниченных товаров.',
  },
  {
    id: 'nam-portal-namport',
    name: 'Namport - закупки портов',
    url: 'https://www.namport.com.na/procurement',
    detail: 'Извещения Уолфиш-Бея и Людерица, включая подготовку к нефтегазовым операциям.',
  },
  {
    id: 'nam-portal-nampower',
    name: 'NamPower',
    url: 'https://www.nampower.com.na/',
    detail: 'Национальная энергокомпания. Тендеры публикуются на сайте компании.',
  },
  {
    id: 'nam-portal-namwater',
    name: 'NamWater',
    url: 'https://www.namwater.com.na/',
    detail: 'Национальный водоканал. Закупки насосов и очистки воды идут через заказчика.',
  },
  {
    id: 'nam-portal-nipdb',
    name: 'NIPDB - сопровождение инвестора',
    url: 'https://www.nipdb.com/',
    detail: 'Первая точка контакта для инвестора с 2021 года. Регистрация компании - в BIPA.',
  },
  {
    id: 'nam-portal-bipa',
    name: 'BIPA - регистрация компаний',
    url: 'https://www.bipa.na/',
    detail: 'Регистрация предприятия до подачи на разрешения и тендер.',
  },
]

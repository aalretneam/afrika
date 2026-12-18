/**
 * Организации и компании для B2B-входа в ДР Конго.
 * Срез досье 17.12.2026; министр промышленности сверен 18.12.2026.
 * Пустые поля - в открытых источниках прямых данных нет.
 */
export type DrcOrg = {
  id: string
  bucket: 'inst' | 'comp'
  type: string
  name: string
  hs: string
  head: string
  web: string
  email: string
  phone: string
  addr: string
  role: string
  sources: string[]
  reliability: 'офиц.' | 'вторич.' | 'смешан.'
  projects: string[]
}

export const drcOrgs: DrcOrg[] = [
  {
    "id": "anapi-agence-nationale-pour-la-promotion-des-investissements",
    "bucket": "inst",
    "type": "Инвестиции",
    "name": "ANAPI - Agence Nationale pour la Promotion des Investissements",
    "hs": "Все ниши",
    "head": "Rachel Pungu Luamba - генеральный директор; Évariste Katshienda - зам. ГД; Stephan Veringa - председатель СД",
    "web": "https://anapi.cd",
    "email": "contact@anapi.cd",
    "phone": "+243 999 925 026",
    "addr": "",
    "role": "Инвестагентство: регистрация инвестпроектов, льготы по Инвесткодексу, сопровождение инвестора Первая точка входа для инвестора",
    "sources": [
      "https://anapi.cd/team"
    ],
    "reliability": "офиц.",
    "projects": []
  },
  {
    "id": "armp-autorit-de-r-gulation-des-march-s-publics",
    "bucket": "inst",
    "type": "Госзакупки",
    "name": "ARMP - Autorité de Régulation des Marchés Publics",
    "hs": "Все ниши (госзакупки)",
    "head": "Me Claude Kayembe Mbayi - генеральный директор",
    "web": "https://armp-rdc.cd",
    "email": "armpdg@armp-rdc.cd",
    "phone": "+243 891 350 000",
    "addr": "Crown Tower, 4-й этаж, угол Batetela и бульв. 30 Juin, Kinshasa-Gombe",
    "role": "Регулятор госзакупок: правила, жалобы, публикация, контроль соблюдения закона о local content",
    "sources": [
      "https://armp-rdc.cd/aboutdg/"
    ],
    "reliability": "офиц.",
    "projects": []
  },
  {
    "id": "dgcmp-direction-g-n-rale-de-contr-le-des-march-s-publics",
    "bucket": "inst",
    "type": "Госзакупки",
    "name": "DGCMP - Direction Générale de Contrôle des Marchés Publics",
    "hs": "Все ниши (госзакупки)",
    "head": "Katembo Komakinga - генеральный директор (назначен в окт. 2025)",
    "web": "https://www.dgcmp.cd",
    "email": "",
    "phone": "",
    "addr": "",
    "role": "Предварительный контроль госзакупок (визирует процедуры госзаказчиков) Сайт dgcmp.cd на 17.12.2026 на техобслуживании; встреча нового ГД с ARMP - на armp-rdc.cd",
    "sources": [
      "https://www.netic-news.net/rdc-katembo-komakinga-nomme-directeur-general-de-la-dgcmp/"
    ],
    "reliability": "вторич.",
    "projects": []
  },
  {
    "id": "arsp-autorit-de-r-gulation-de-la-sous-traitance-dans-le-secteur-priv",
    "bucket": "inst",
    "type": "Local content",
    "name": "ARSP - Autorité de Régulation de la Sous-traitance dans le Secteur Privé",
    "hs": "Все ниши",
    "head": "Juan Ted Beleshayi Kasanda - генеральный директор (с июня 2026, сменил Miguel Kashal)",
    "web": "https://arsp.cd",
    "email": "contact@arsp.cd",
    "phone": "+243 824 940 440",
    "addr": "Kinshasa-Gombe",
    "role": "Регулятор субподряда (закон 17/001): реестр субподрядчиков, дерогации для иностранцев, портал тендеров майнеров Контакты - официальный сайт; смена ГД - echo.cd и официальная LinkedIn-страница ARSP. Регистрация: formulaire.arsp.cd; тендеры: appeldoffre.arsp.cd",
    "sources": [
      "https://arsp.cd/en/contact"
    ],
    "reliability": "смешан.",
    "projects": []
  },
  {
    "id": "dgda-direction-g-n-rale-des-douanes-et-accises",
    "bucket": "inst",
    "type": "Таможня",
    "name": "DGDA - Direction Générale des Douanes et Accises",
    "hs": "Все ниши",
    "head": "Bernard Kabese Musangu - генеральный директор; замы: Jean-Louis Bauna Mabolia, Jean-Claude Kalenga Makonga",
    "web": "https://douane.gouv.cd",
    "email": "dgda@douane.gouv.cd; info@douane.gouv.cd",
    "phone": "+243 821 920 215",
    "addr": "",
    "role": "Таможня и акцизы, под Минфином",
    "sources": [
      "https://douane.gouv.cd/dgda/structure-organisationnelle/"
    ],
    "reliability": "офиц.",
    "projects": []
  },
  {
    "id": "occ-office-congolais-de-contr-le",
    "bucket": "inst",
    "type": "Контроль качества",
    "name": "OCC - Office Congolais de Contrôle",
    "hs": "Все ниши",
    "head": "Prof. Pierre Lohohola Osomba - ГД (с 3.06.2026); Christelle Muabilu - зам. ГД; Dr Patrice Nowa - председатель СД",
    "web": "https://www.occ.cd",
    "email": "",
    "phone": "",
    "addr": "",
    "role": "Обязательный контроль соответствия импорта; предотгрузочная инспекция (оператор меняется с BIVAC на SGS) Публичные email/телефон центрального офиса на сайте не найдены - см. «Что искать самому»",
    "sources": [
      "https://www.occ.cd/2026/06/04/tout-savoir-sur-lactuel-comite-de-direction-de-locc/"
    ],
    "reliability": "офиц.",
    "projects": []
  },
  {
    "id": "g-camines",
    "bucket": "inst",
    "type": "Госкомпании",
    "name": "Gécamines",
    "hs": "Все ниши",
    "head": "Baraka Kabemba - администратор-ГД (с 23.02.2026); Jack Masangu A-Mwanza - зам. по финансам и участиям; Ludovic Monga Banza - зам. ГД",
    "web": "https://gecamines.cd",
    "email": "info@gecamines.cd",
    "phone": "+243 970 053 195; +243 813 010 404",
    "addr": "Lubumbashi",
    "role": "Госхолдинг меди/кобальта; партнёр почти всех СП в Катанге",
    "sources": [
      "https://gecamines.cd/about-us/organe-de-gestion/"
    ],
    "reliability": "офиц.",
    "projects": []
  },
  {
    "id": "snel-sa-soci-t-nationale-d-lectricit",
    "bucket": "inst",
    "type": "Госкомпании",
    "name": "SNEL SA - Société Nationale d'Électricité",
    "hs": "Все ниши",
    "head": "Prof. Dr. Ir. Teddy Lwamba Muba - ГД; Bienvenue Monyango - зам. ГД; Luc Badibanga Mwanza - председатель СД",
    "web": "https://www.snel.cd",
    "email": "info@snel.cd",
    "phone": "",
    "addr": "2831 Av. de la Justice, Kinshasa-Gombe",
    "role": "Национальная энергокомпания: сети, ГЭС Инга-1/2, закупки оборудования Телефон на сайте - заглушка, не использовать",
    "sources": [
      "https://www.snel.cd/equipe-dirigeante"
    ],
    "reliability": "офиц.",
    "projects": [
      "cod-inga-preparation"
    ]
  },
  {
    "id": "regideso-sa",
    "bucket": "inst",
    "type": "Госкомпании",
    "name": "REGIDESO SA",
    "hs": "Все ниши",
    "head": "David Tshilumba Mutombo - ГД; Jean Bosco Mwaka Indele - зам. ГД; Alphonse Kisolokele - председатель СД",
    "web": "https://www.regideso.cd",
    "email": "",
    "phone": "",
    "addr": "",
    "role": "Водоканал страны: насосы, фильтрация, подключения (ниши 841370, 842121) Контакты закупочного отдела не опубликованы",
    "sources": [
      "https://www.regideso.cd/apropos/conseilAdmin/leadership"
    ],
    "reliability": "офиц.",
    "projects": [
      "cod-kinshasa-water"
    ]
  },
  {
    "id": "sncc-soci-t-nationale-des-chemins-de-fer-du-congo",
    "bucket": "inst",
    "type": "Госкомпании",
    "name": "SNCC - Société Nationale des Chemins de fer du Congo",
    "hs": "Все ниши",
    "head": "Fabien Mutomb Kan Kato - ГД (подтверждено публикациями июля 2026)",
    "web": "",
    "email": "",
    "phone": "",
    "addr": "",
    "role": "Ж/д Катанги и Касаи, стыковка с коридорами Лобиту и Дар-эс-Салам Официальный сайт с контактами не найден",
    "sources": [
      "https://actualite.cd/2026/07/24/sncc-le-dg-fabien-mutomb-defend-son-bilan-sur-les-retraites-et-les-salaires-des"
    ],
    "reliability": "вторич.",
    "projects": [
      "cod-lobito-corridor"
    ]
  },
  {
    "id": "sctp-sa-ex-onatra",
    "bucket": "inst",
    "type": "Госкомпании",
    "name": "SCTP SA (ex-ONATRA)",
    "hs": "Все ниши",
    "head": "Martin Lukusa - ГД по прессе. 17.12.2026 Profondeur пишет о споре вокруг его статуса; подтверждённой замены в открытых источниках нет.",
    "web": "",
    "email": "",
    "phone": "",
    "addr": "",
    "role": "Порты Матади/Бома, речной транспорт и ж/д Матади-Киншаса Статус руководства перепроверить",
    "sources": [
      "https://www.une.cd/rdc-mathieu-mananga-martin-lukusa-et-gabin-lulendu-nommes-a-la-tete-de-la-sctp"
    ],
    "reliability": "вторич.",
    "projects": [
      "cod-banana-port"
    ]
  },
  {
    "id": "adpi-rdc-agence-pour-le-d-veloppement-et-la-promotion-du-projet-grand-in",
    "bucket": "inst",
    "type": "Энергетика",
    "name": "ADPI-RDC - Agence pour le Développement et la Promotion du projet Grand Inga",
    "hs": "Все ниши",
    "head": "Bob Mabiala Mvumbi - ГД (по LinkedIn и прессе)",
    "web": "https://adpi-rdc.com",
    "email": "",
    "phone": "+243 81 19 71 504",
    "addr": "",
    "role": "Исполнитель «Инга-3» (P506438), закупки исследований и консультантов Телефон - с официального сайта; имя ГД - вторичные источники",
    "sources": [
      "https://adpi-rdc.com/"
    ],
    "reliability": "смешан.",
    "projects": [
      "cod-inga-preparation"
    ]
  },
  {
    "id": "cep-o-cellule-d-ex-cution-des-projets-eau",
    "bucket": "inst",
    "type": "Водоснабжение",
    "name": "CEP-O - Cellule d'Exécution des Projets-Eau",
    "hs": "841370, 842121",
    "head": "",
    "web": "https://www.cepordc.com",
    "email": "cepo@cepordc.com",
    "phone": "+243 978 254 141",
    "addr": "22007, Route de Matadi, Binza-Ozone, Kinshasa-Ngaliema",
    "role": "Группа реализации проектов Минводэнерго; исполнитель «Воды Киншасы» (P513301), ведёт тендеры Открытый тендер до 08.01.2027",
    "sources": [
      "https://www.cepordc.com/opportunites/construction-du-nouveau-systeme-de-captage-sur-le-fleuve-congo-y-compris-la-fourniture-et-la-pose-des-conduites-de-refoulement-deau-brute"
    ],
    "reliability": "офиц.",
    "projects": [
      "cod-kinshasa-water"
    ]
  },
  {
    "id": "министерство-внешней-торговли-commerce-ext-rieur",
    "bucket": "inst",
    "type": "Министерства",
    "name": "Министерство внешней торговли (Commerce Extérieur)",
    "hs": "Все ниши",
    "head": "Julien Paluku Kahongya - министр",
    "web": "https://www.commerce.gouv.cd",
    "email": "Communicationcomex@gmail.com",
    "phone": "+243 821 419 414",
    "addr": "Immeuble Paul Panda Farnana, aile C, 4-й эт., Bd Triomphal, Lingwala, Kinshasa",
    "role": "Импортный режим, курирует OCC и предотгрузочную инспекцию Email на gmail указан на официальном сайте",
    "sources": [
      "https://www.commerce.gouv.cd/contactez_nous"
    ],
    "reliability": "офиц.",
    "projects": []
  },
  {
    "id": "министерство-горнорудной-промышленности-mines",
    "bucket": "inst",
    "type": "Министерства",
    "name": "Министерство горнорудной промышленности (Mines)",
    "hs": "Все ниши",
    "head": "Louis Watum Kabamba - министр",
    "web": "https://www.mines.gouv.cd",
    "email": "info@mines.gouv.cd",
    "phone": "+243 813 427 111",
    "addr": "Угол бульв. 30 Juin и av. Père Boka, Kinshasa-Gombe",
    "role": "Лицензии, кадастр, политика по стратегическим минералам",
    "sources": [
      "https://www.mines.gouv.cd/"
    ],
    "reliability": "офиц.",
    "projects": []
  },
  {
    "id": "министерство-водных-ресурсов-и-электроэнергии-mrhe",
    "bucket": "inst",
    "type": "Министерства",
    "name": "Министерство водных ресурсов и электроэнергии (MRHE)",
    "hs": "Все ниши",
    "head": "Aimé Molendo Sakombi - министр",
    "web": "https://mrhe.gouv.cd",
    "email": "contact@mrhe.gouv.cd",
    "phone": "+243 826 780 873; +243 997 211 245",
    "addr": "Immeuble REGIDESO, 15-й эт., 5963 Bd du 30 Juin, Kinshasa-Gombe",
    "role": "Курирует SNEL, REGIDESO, CEP-O, «Инга»",
    "sources": [
      "https://mrhe.gouv.cd/"
    ],
    "reliability": "офиц.",
    "projects": [
      "cod-kinshasa-water",
      "cod-inga-preparation"
    ]
  },
  {
    "id": "министерство-сельского-хозяйства-и-продбезопасности",
    "bucket": "inst",
    "type": "Министерства",
    "name": "Министерство сельского хозяйства и продбезопасности",
    "hs": "Все ниши",
    "head": "Muhindo Nzangi Butondo - министр",
    "web": "https://agriculture.gouv.cd",
    "email": "info@agriculture.gouv.cd; sg@agriculture.gouv.cd",
    "phone": "",
    "addr": "Угол av. Batetela и Bd du 30 Juin, Kinshasa-Gombe",
    "role": "АПК, мукомольная переработка, механизация",
    "sources": [
      "https://agriculture.gouv.cd/contact/"
    ],
    "reliability": "офиц.",
    "projects": []
  },
  {
    "id": "министерство-инфраструктуры-и-общественных-работ-itp",
    "bucket": "inst",
    "type": "Министерства",
    "name": "Министерство инфраструктуры и общественных работ (ITP)",
    "hs": "Все ниши",
    "head": "John Banza Lunda - министр",
    "web": "https://www.infrastructures.gouv.cd",
    "email": "",
    "phone": "",
    "addr": "",
    "role": "Дороги, мосты, госзаказ на стройтехнику Контакты министерства не опубликованы",
    "sources": [
      "https://www.primature.gouv.cd/gouvernement/membres-gouvernement-2/"
    ],
    "reliability": "офиц.",
    "projects": []
  },
  {
    "id": "министерство-национальной-экономики",
    "bucket": "inst",
    "type": "Министерства",
    "name": "Министерство национальной экономики",
    "hs": "Все ниши",
    "head": "Daniel Mukoko Samba - вице-премьер, министр",
    "web": "https://economie.gouv.cd",
    "email": "info@economie.gouv.cd",
    "phone": "+243 998 281 875",
    "addr": "5-й эт., Immeuble du Gouvernement, Bd du 30 Juin, Kinshasa",
    "role": "Цены, конкуренция, лицензии на импорт отдельных товаров",
    "sources": [
      "https://economie.gouv.cd/contact"
    ],
    "reliability": "офиц.",
    "projects": []
  },
  {
    "id": "министерство-финансов",
    "bucket": "inst",
    "type": "Министерства",
    "name": "Министерство финансов",
    "hs": "Все ниши",
    "head": "Doudou Fwamba Likunde - министр",
    "web": "https://www.finances.gouv.cd",
    "email": "cabinet@finances.gouv.cd",
    "phone": "",
    "addr": "Centre Financier de Kinshasa, 1 Zongotolo, Kinshasa-Gombe",
    "role": "Налоги, таможня (DGDA), льготы по контрактам",
    "sources": [
      "https://finances.gouv.cd/contact"
    ],
    "reliability": "офиц.",
    "projects": []
  },
  {
    "id": "министерство-промышленности",
    "bucket": "inst",
    "type": "Министерства",
    "name": "Министерство промышленности",
    "hs": "Все ниши",
    "head": "Justin Kalumba Mwana-Ngongo - министр промышленности ad interim с ноября 2025 года (сайт министерства; ACP 08.12.2026). Страница Primature «Suminwa II» указывает его только как министра предпринимательства и МСП и не называет отдельного министра промышленности. Неофициальный список «Suminwa III» называет Trésor Lutala Mutiki; официальный указ о таком составе на Primature не найден.",
    "web": "https://industrie.gouv.cd",
    "email": "info@industrie.gouv.cd; secretariat@industrie.gouv.cd",
    "phone": "+243 829 446 270; +243 991 331 978",
    "addr": "2-й уровень, Immeuble du Gouvernement, Boulevard Triomphal, Kinshasa - Lingwala",
    "role": "Промполитика, локализация, сборочные производства. Контакты - с официального сайта министерства. Действующий статус портфеля нужно сверять с указом о составе правительства.",
    "sources": [
      "https://industrie.gouv.cd/le-ministere/anciens-ministres/justin-kalumba-mwana-ngongo/",
      "https://acp.cd/business/forum-economique-rdc-italie-une-mission-preparatoire-effectuee-en-italie-par-une-delegation-congolaise/",
      "https://www.primature.gouv.cd/gouvernement/membres-gouvernement-2/"
    ],
    "reliability": "смешан.",
    "projects": []
  },
  {
    "id": "премьер-министр-primature",
    "bucket": "inst",
    "type": "Правительство",
    "name": "Премьер-министр (Primature)",
    "hs": "Все ниши",
    "head": "Judith Suminwa Tuluka - премьер-министр",
    "web": "https://www.primature.gouv.cd",
    "email": "cabinet@primature.gouv.cd",
    "phone": "+243 81 555 56 57",
    "addr": "",
    "role": "Глава правительства; приёмная для обращений высокого уровня Официальный сайт ещё показывает состав «Suminwa II»; по ключевым министрам состав совпадает со списком «Suminwa III»",
    "sources": [
      "https://www.primature.gouv.cd/gouvernement/membres-gouvernement-2/"
    ],
    "reliability": "офиц.",
    "projects": []
  },
  {
    "id": "fec-f-d-ration-des-entreprises-du-congo",
    "bucket": "inst",
    "type": "Ассоциации",
    "name": "FEC - Fédération des Entreprises du Congo",
    "hs": "Все ниши",
    "head": "Robert Malumba - президент (с 2023); Thierry Ngoy Kasumba - администратор-делегат",
    "web": "https://fec-rdc.com",
    "email": "fec@fec-rdc.com",
    "phone": "+243 812 488 909",
    "addr": "10 Av. des Aviateurs, Kinshasa-Gombe",
    "role": "Главный бизнес-союз; провинциальные отделения в Катанге и Конго-Централь",
    "sources": [
      "https://fec-rdc.com/contact/"
    ],
    "reliability": "офиц.",
    "projects": []
  },
  {
    "id": "chambre-des-mines-fec",
    "bucket": "inst",
    "type": "Ассоциации",
    "name": "Chambre des Mines (FEC)",
    "hs": "Все ниши",
    "head": "Kassongo Bin Nassor (TFM) - президент (избран в апр. 2025)",
    "web": "https://chambredesminesrdc.org",
    "email": "",
    "phone": "",
    "addr": "",
    "role": "Горная палата: майнеры Катанги, сессии по local content и ARSP Страница «Mot du président» на сайте палаты отдаёт 404",
    "sources": [
      "https://fec-rdc.com/monsieur-kassongo-bin-nassor-de-tfm-elu-president-de-la-chambre-des-mines/"
    ],
    "reliability": "офиц.",
    "projects": []
  },
  {
    "id": "copemeco-conf-d-ration-des-pme-du-congo",
    "bucket": "inst",
    "type": "Ассоциации",
    "name": "COPEMECO - Confédération des PME du Congo",
    "hs": "Все ниши",
    "head": "",
    "web": "https://copemeco.cd",
    "email": "",
    "phone": "",
    "addr": "",
    "role": "Союз МСП - пул потенциальных субподрядчиков с 51% местного капитала Контакты и руководство - вручную",
    "sources": [
      "https://copemeco.cd/"
    ],
    "reliability": "офиц.",
    "projects": []
  },
  {
    "id": "посольство-российской-федерации-в-др-конго",
    "bucket": "inst",
    "type": "Россия",
    "name": "Посольство Российской Федерации в ДР Конго",
    "hs": "Все ниши",
    "head": "Тихазе Карл Карлович - Чрезвычайный и Полномочный Посол; Токмаков Виктор Геннадьевич - советник-посланник",
    "web": "https://drc.mid.ru",
    "email": "ambrus_drc@mail.ru",
    "phone": "+243 998 743 189; экстренная +243 858 271 983",
    "addr": "80 Av. de la Justice, Kinshasa-Gombe",
    "role": "Официальный канал: торгово-экономическое и военно-техническое сотрудничество, визиты Часы работы пн-пт 8:30-16:30",
    "sources": [
      "https://drc.mid.ru/ru/embassy/members/"
    ],
    "reliability": "офиц.",
    "projects": []
  },
  {
    "id": "kamoa-copper-sa-ivanhoe-mines-zijin",
    "bucket": "comp",
    "type": "Майнинг",
    "name": "Kamoa Copper SA (Ivanhoe Mines / Zijin)",
    "hs": "841370, 842121, 401110",
    "head": "",
    "web": "https://www.kamoacopper.com",
    "email": "contracts@kamoacopper.com; tenders@kamoacopper.com",
    "phone": "+243 996 072 600",
    "addr": "Kolwezi, Lualaba",
    "role": "841370 насосы; 842121 водоочистка; 401110 шины; Горное оборудование/сервис - медный комплекс Камоа-Какула, Колвези Открытые тендеры: сначала EOI на contracts@, потом приглашение; нужен статус ARSP",
    "sources": [
      "https://www.kamoacopper.com/en/procurement/"
    ],
    "reliability": "офиц.",
    "projects": []
  },
  {
    "id": "kipushi-corporation-sas-kico-ivanhoe",
    "bucket": "comp",
    "type": "Майнинг",
    "name": "Kipushi Corporation SAS (KICO, Ivanhoe)",
    "hs": "841370",
    "head": "",
    "web": "",
    "email": "kicot@kipushicorp.com",
    "phone": "",
    "addr": "Kipushi, Haut-Katanga",
    "role": "841370 насосы; Горное оборудование/сервис - цинковый рудник Кипуши Адрес для EOI взят из тендерной документации на портале ARSP",
    "sources": [
      "https://appeldoffre.arsp.cd/doc/1777964715_4HT5TE25W6IPsmd"
    ],
    "reliability": "вторич.",
    "projects": []
  },
  {
    "id": "tenke-fungurume-mining-tfm-cmoc",
    "bucket": "comp",
    "type": "Майнинг",
    "name": "Tenke Fungurume Mining (TFM, CMOC)",
    "hs": "841370, 842121, 401110",
    "head": "",
    "web": "https://www.tfmofficial.com",
    "email": "info@tfm.cmoc.com",
    "phone": "",
    "addr": "TFM Building, Route Aéroport, C. Annexe, Lubumbashi",
    "role": "841370 насосы; 842121 водоочистка; 401110 шины; Горное оборудование/сервис - медь/кобальт, Фунгуруме Закупки централизованы в CMOC; MRO - через e-commerce платформу CMOC",
    "sources": [
      "https://www.tfmofficial.com/en/opportunity/tenders"
    ],
    "reliability": "офиц.",
    "projects": []
  },
  {
    "id": "kisanfu-mining-kfm-cmoc",
    "bucket": "comp",
    "type": "Майнинг",
    "name": "Kisanfu Mining (KFM, CMOC)",
    "hs": "841370",
    "head": "",
    "web": "https://en.cmoc.com",
    "email": "",
    "phone": "",
    "addr": "Lualaba",
    "role": "841370 насосы; Горное оборудование/сервис - кобальт/медь, Луалаба Отдельного портала поставщиков нет; закупки через системы CMOC - вход через TFM",
    "sources": [
      "https://www.cmoc.com/html/2025/News_0106/304.html"
    ],
    "reliability": "офиц.",
    "projects": []
  },
  {
    "id": "kamoto-copper-company-kcc-glencore",
    "bucket": "comp",
    "type": "Майнинг",
    "name": "Kamoto Copper Company (KCC, Glencore)",
    "hs": "841370, 842121, 401110",
    "head": "",
    "web": "https://www.kamotocoppercompany.com",
    "email": "",
    "phone": "",
    "addr": "Kolwezi, Lualaba",
    "role": "841370 насосы; 842121 водоочистка; 401110 шины; Горное оборудование/сервис - Колвези Портал RFQ: suppliers.kamotocoppercompany.com; счета через Pagero",
    "sources": [
      "https://www.kamotocoppercompany.com/en/suppliers"
    ],
    "reliability": "офиц.",
    "projects": []
  },
  {
    "id": "mutanda-mining-mumi-glencore",
    "bucket": "comp",
    "type": "Майнинг",
    "name": "Mutanda Mining (MUMI, Glencore)",
    "hs": "841370",
    "head": "",
    "web": "https://www.mutandamining.com",
    "email": "Mumi.Tender@mutandamining.com",
    "phone": "",
    "addr": "Lualaba",
    "role": "841370 насосы; Горное оборудование/сервис - медь/кобальт, Луалаба Тендеры публикуются на странице Suppliers; подтверждать участие письмом",
    "sources": [
      "https://www.mutandamining.com/en/suppliers"
    ],
    "reliability": "офиц.",
    "projects": []
  },
  {
    "id": "kibali-goldmines-sa-barrick",
    "bucket": "comp",
    "type": "Майнинг",
    "name": "Kibali Goldmines SA (Barrick)",
    "hs": "841370",
    "head": "",
    "web": "https://www.barrick.com/English/operations/kibali/default.aspx",
    "email": "",
    "phone": "",
    "addr": "Doko, Watsa, Haut-Uélé",
    "role": "841370 насосы; Горное оборудование/сервис - золото, Верхнее Уэле Тендеры (коды PRJ-26-…-KGM) публикуются на портале ARSP; на 17.12.2026 открыт тендер на бурение дренажных скважин до 17.01.2027",
    "sources": [
      "https://appeldoffre.arsp.cd/"
    ],
    "reliability": "офиц.",
    "projects": []
  },
  {
    "id": "mmg-kinsevere",
    "bucket": "comp",
    "type": "Майнинг",
    "name": "MMG Kinsevere",
    "hs": "841370, 401110",
    "head": "",
    "web": "https://www.mmg.com/our-business/kinsevere/",
    "email": "drc.administration@mmg.com",
    "phone": "+243 81 710 8143",
    "addr": "Haut-Katanga",
    "role": "841370 насосы; 401110 шины; Горное оборудование/сервис - медь/кобальт, 30 км от Лубумбаши Тендерные объявления публикуются на mmg.com и на портале ARSP",
    "sources": [
      "https://www.mmg.com/our-business/kinsevere/"
    ],
    "reliability": "офиц.",
    "projects": []
  },
  {
    "id": "erg-africa-metalkol-boss-mining",
    "bucket": "comp",
    "type": "Майнинг",
    "name": "ERG Africa (Metalkol, Boss Mining)",
    "hs": "841370, 842121",
    "head": "",
    "web": "https://www.ergafrica.com",
    "email": "",
    "phone": "+243 82 619 2741",
    "addr": "238 Route Likasi, C. Annexe, Lubumbashi",
    "role": "841370 насосы; 842121 водоочистка; Горное оборудование/сервис Онлайн-форма предварительной регистрации поставщика",
    "sources": [
      "https://www.ergafrica.com/register-to-become-a-prospective-supplier/"
    ],
    "reliability": "офиц.",
    "projects": []
  },
  {
    "id": "alphamin-bisie-mining",
    "bucket": "comp",
    "type": "Майнинг",
    "name": "Alphamin Bisie Mining",
    "hs": "841370",
    "head": "",
    "web": "https://www.alphaminresources.com",
    "email": "",
    "phone": "+243 810 003 943",
    "addr": "Bisie, Nord-Kivu",
    "role": "841370 насосы; Горное оборудование/сервис - олово, Северное Киву Зона конфликта на востоке - повышенный риск",
    "sources": [
      "https://www.alphaminresources.com/contact/"
    ],
    "reliability": "офиц.",
    "projects": []
  },
  {
    "id": "congo-equipment-дилер-caterpillar-юг",
    "bucket": "comp",
    "type": "Техника",
    "name": "Congo Equipment (дилер Caterpillar, юг)",
    "hs": "401110",
    "head": "",
    "web": "https://www.congo-equipment.com",
    "email": "contact@congo-equipment.com",
    "phone": "+243 82 500 3150",
    "addr": "N°66 Route Kinsevere, C. Annexe, Lubumbashi (+ Kolwezi)",
    "role": "Горное оборудование/сервис; 401110 шины; генераторы На странице контактов - прямые email руководителей направлений",
    "sources": [
      "https://www.congo-equipment.com/en/contact-us.html"
    ],
    "reliability": "офиц.",
    "projects": []
  },
  {
    "id": "tractafric-equipment-rdc-дилер-caterpillar",
    "bucket": "comp",
    "type": "Техника",
    "name": "Tractafric Equipment RDC (дилер Caterpillar)",
    "hs": "Техника",
    "head": "",
    "web": "https://www.tractafric-equipment.com/en/drc.html",
    "email": "",
    "phone": "Киншаса +243 808 396 766; Лубумбаши +243 898 620 068",
    "addr": "Bd du 30 Juin, rond-point Socimat, Kinshasa-Gombe",
    "role": "Горное оборудование/сервис; АПК; энергетика Филиалы: Киншаса, Колвези, Лубумбаши",
    "sources": [
      "https://www.tractafric-equipment.com/en/drc.html"
    ],
    "reliability": "офиц.",
    "projects": []
  },
  {
    "id": "bia-rdc-дилер-komatsu",
    "bucket": "comp",
    "type": "Техника",
    "name": "BIA RDC (дилер Komatsu)",
    "hs": "Техника",
    "head": "",
    "web": "https://biagroup.com",
    "email": "",
    "phone": "+243 84 84 43 000",
    "addr": "17 Av. Hewa Bora, Quartier Industriel, Lubumbashi",
    "role": "Горное оборудование/сервис; генераторы",
    "sources": [
      "https://www.komatsu-africa.com/en/find-a-dealer/bia-rdc"
    ],
    "reliability": "офиц.",
    "projects": []
  },
  {
    "id": "cfao-equipment-rdc-шинный-центр",
    "bucket": "comp",
    "type": "Шины / авто",
    "name": "CFAO Equipment RDC (шинный центр)",
    "hs": "401110",
    "head": "",
    "web": "https://www.cfaoequipment-rdc.com",
    "email": "",
    "phone": "+243 852 000 260",
    "addr": "34 Bd Congo-Japon, Kinshasa",
    "role": "401110 шины Продажа и монтаж шин для легковых, 4x4 и грузовиков",
    "sources": [
      "https://www.cfaoequipment-rdc.com/fr/pneus/view/cfao-equipment-rdc-kinshasa"
    ],
    "reliability": "офиц.",
    "projects": []
  },
  {
    "id": "davis-shirtliff-филиал-лубумбаши",
    "bucket": "comp",
    "type": "Вода / солнце",
    "name": "Davis & Shirtliff - филиал Лубумбаши",
    "hs": "841370, 842121",
    "head": "Joelle Ntambwe - управляющая филиалом",
    "web": "https://www.davisandshirtliff.com/drc-branches",
    "email": "",
    "phone": "+243 978 115 412; +243 852 758 553",
    "addr": "No. 20734 Bd Msiri, Lubumbashi",
    "role": "841370 насосы; 842121 водоочистка; солнечные насосные станции Кенийская группа: конкурент и потенциальный дистрибьютор",
    "sources": [
      "https://www.davisandshirtliff.com/drc-branches"
    ],
    "reliability": "офиц.",
    "projects": []
  },
  {
    "id": "goshop-energy-партнёр-grundfos",
    "bucket": "comp",
    "type": "Вода / солнце",
    "name": "GoShop Energy (партнёр Grundfos)",
    "hs": "841370",
    "head": "",
    "web": "https://www.goshop.cd",
    "email": "kin@goshop.energy; lubum@goshop.energy; kolwezi@goshop.energy",
    "phone": "Киншаса +243 991 473 328; Лубумбаши +243 972 612 406; Колвези +243 979 809 777",
    "addr": "3689 Av. Isiro, Gombe, Kinshasa",
    "role": "841370 насосы; солнечная энергетика Также офисы в Гоме, Букаву, Кисангани, Буниа, Бени",
    "sources": [
      "https://www.goshop.cd/fr/our-offices"
    ],
    "reliability": "офиц.",
    "projects": []
  },
  {
    "id": "agl-africa-global-logistics-западная-дрк",
    "bucket": "comp",
    "type": "Логистика",
    "name": "AGL - Africa Global Logistics, Западная ДРК",
    "hs": "Логистика",
    "head": "",
    "web": "https://www.aglgroup.com/en/transport-logistique-afrique/republique-democratique-du-congo-ouest",
    "email": "CD002-sales.odrc-kinshasa@aglgroup.com",
    "phone": "+243 815 563 445",
    "addr": "4200 Av. Sovema, Kinshasa",
    "role": "Логистика: Матади, Муанда, Киншаса",
    "sources": [
      "https://www.aglgroup.com/en/transport-logistique-afrique/republique-democratique-du-congo-ouest"
    ],
    "reliability": "офиц.",
    "projects": [
      "cod-banana-port"
    ]
  },
  {
    "id": "agl-africa-global-logistics-южная-дрк-катанга",
    "bucket": "comp",
    "type": "Логистика",
    "name": "AGL - Africa Global Logistics, Южная ДРК (Катанга)",
    "hs": "Логистика",
    "head": "",
    "web": "https://www.aglgroup.com/en/transport-logistique-afrique/republique-democratique-du-congo-sud",
    "email": "CD002-sales.katanga@aglgroup.com",
    "phone": "+243 815 563 445",
    "addr": "",
    "role": "Логистика: Лубумбаши, Колвези, склады 28 980 м²",
    "sources": [
      "https://www.aglgroup.com/en/transport-logistique-afrique/republique-democratique-du-congo-sud"
    ],
    "reliability": "офиц.",
    "projects": []
  },
  {
    "id": "matadi-gateway-terminal-ictsi-dr-congo",
    "bucket": "comp",
    "type": "Логистика",
    "name": "Matadi Gateway Terminal (ICTSI DR Congo)",
    "hs": "Логистика",
    "head": "",
    "web": "https://www.mgt.cd",
    "email": "MGTcustserv@idrcsa.com; MGTbilling@idrcsa.com",
    "phone": "+243 829 999 527",
    "addr": "Matadi, Kongo Central",
    "role": "Логистика: контейнерный терминал Матади",
    "sources": [
      "https://www.mgt.cd/en/contact"
    ],
    "reliability": "офиц.",
    "projects": [
      "cod-banana-port"
    ]
  },
  {
    "id": "lobito-atlantic-railway-lar",
    "bucket": "comp",
    "type": "Логистика",
    "name": "Lobito Atlantic Railway (LAR)",
    "hs": "Логистика",
    "head": "",
    "web": "https://www.lobitoatlantic.com",
    "email": "",
    "phone": "",
    "addr": "",
    "role": "Логистика: ж/д Колвези - порт Лобиту (Ангола) Коридор работает: LAR вывез 12 143 т меди из Колвези одним рейсом",
    "sources": [
      "https://www.lobitoatlantic.com/contact-us/"
    ],
    "reliability": "офиц.",
    "projects": [
      "cod-lobito-corridor"
    ]
  },
  {
    "id": "midema-minoterie-de-matadi-seaboard",
    "bucket": "comp",
    "type": "FMCG / АПК",
    "name": "Midema - Minoterie de Matadi (Seaboard)",
    "hs": "843780",
    "head": "",
    "web": "https://seaboardoverseas.com/location/midema/",
    "email": "",
    "phone": "+243 81 555 8000",
    "addr": "13 Av. de la Mongala, Gombe, Kinshasa",
    "role": "843780 мукомольное - крупнейший мельничный комбинат Покупатель запчастей и оборудования для помола",
    "sources": [
      "https://seaboardoverseas.com/location/midema/"
    ],
    "reliability": "офиц.",
    "projects": []
  },
  {
    "id": "bracongo-castel",
    "bucket": "comp",
    "type": "FMCG / АПК",
    "name": "Bracongo (Castel)",
    "hs": "841850, 842121",
    "head": "",
    "web": "https://bracongo.cd",
    "email": "bracongo.contact@castel-afrique.com",
    "phone": "Отдел поставщиков: +243 82 850 04 60",
    "addr": "7666 Av. des Brasseries, Kingabwa, Limete, Kinshasa",
    "role": "841850 холод. витрины; 842121 водоочистка - пивоварение и напитки Отдельный телефон для поставщиков",
    "sources": [
      "https://bracongo.cd/Contact"
    ],
    "reliability": "офиц.",
    "projects": []
  },
  {
    "id": "bralima-heineken",
    "bucket": "comp",
    "type": "FMCG / АПК",
    "name": "Bralima (Heineken)",
    "hs": "841850, 842121",
    "head": "",
    "web": "",
    "email": "",
    "phone": "",
    "addr": "Kinshasa",
    "role": "841850 холод. витрины; 842121 водоочистка - пивоварение Тендеры публикует через Radio Okapi; прямые контакты закупок - вручную",
    "sources": [
      "https://www.radiookapi.net/offre-demploi/bralima-appels-doffres-pour-plusieurs-services"
    ],
    "reliability": "вторич.",
    "projects": []
  },
  {
    "id": "kin-march",
    "bucket": "comp",
    "type": "Ритейл",
    "name": "Kin Marché",
    "hs": "841850",
    "head": "",
    "web": "https://www.kinmarche.com",
    "email": "info@kinmarche.com",
    "phone": "+243 89 144 1111",
    "addr": "Kinshasa",
    "role": "841850 холод. витрины - сеть супермаркетов и опт, холодовая цепь",
    "sources": [
      "https://www.kinmarche.com/contact-us"
    ],
    "reliability": "офиц.",
    "projects": []
  }
]

export function orgsForHs(hs: string): DrcOrg[] {
  return drcOrgs.filter((o) => {
    if (o.hs === 'Все ниши' || o.hs.startsWith('Все ниши')) return true
    return o.hs.split(/[,;]/).some((part) => {
      const token = part.trim()
      return token === hs || token.startsWith(hs)
    })
  })
}

export function orgsForProject(projectId: string): DrcOrg[] {
  return drcOrgs.filter((o) => o.projects.includes(projectId))
}

/** Тендерные площадки и порталы поставщиков по Замбии. Срез 17.12.2026. */
export type ZmbPortal = {
  id: string
  name: string
  url: string
  detail: string
}

export const zmbPortals: ZmbPortal[] = [
  {
    id: "portal-1",
    name: "ZPPA e-GP (все госзакупки)",
    url: "https://eprocure.zppa.org.zm/epps/home.do",
    detail: "Поиск тендеров, документы, электронная подача. Регистрация: PACRA, ZRA TPIN, K300.",
  },
  {
    id: "portal-2",
    name: "ZESCO — тендеры",
    url: "https://www.zesco.co.zm/tender",
    detail: "Подстанции и ЛЭП (RETRADE: Касама—Наконде 330 кВ, подстанции Наконде/Касама и др.).",
  },
  {
    id: "portal-3",
    name: "RDA — тендеры",
    url: "https://rda.org.zm/services?type=Construction",
    detail:
      "Серендже - Мпика (RFB RDA/CE/LB/001). Addendum No. 3: приём до 30.12.2026, 10:30. На сайте RDA у части карточек указано Closing 29 Dec - сверяйте пакет.",,
  },
  {
    id: "portal-4",
    name: "FRA — тендеры",
    url: "https://fra.org.zm/index.php/tenders/",
    detail: "Госзаготовитель зерна: логистика, мешки, склады.",
  },
  {
    id: "portal-5",
    name: "Всемирный банк — TRACER (Серендже—Мпика)",
    url: "https://projects.bancomundial.org/es/projects-operations/procurement-detail/OP00475760",
    detail: "Карточка закупки по проекту, на котором идёт дорога T2.",
  },
  {
    id: "portal-6",
    name: "Всемирный банк — план закупок ISAT (P514111)",
    url: "https://documents.worldbank.org/en/publication/documents-reports/documentdetail/099110626104538753",
    detail: "План закупок по ирригационному проекту, действует STEP.",
  },
  {
    id: "portal-7",
    name: "Всемирный банк — план закупок Замбия—Малави (P515018)",
    url: "https://documents.worldbank.org/en/publication/documents-reports/documentdetail/099111226084538907",
    detail: "Пакет ZESCO на US$43 млн.",
  },
  {
    id: "portal-8",
    name: "AfDB — уведомления о закупках (пример по Замбии)",
    url: "https://www.afdb.org/en/documents/eoi-zambia-construction-supervision-upgrading-bituminous-standard-63km-mwinilunga-jimbe-road-t5-lot-2-lobito-integrated-economic-corridor-development-project",
    detail: "EOI 2026: дорога Mwinilunga—Jimbe (коридор Лобиту), Chiansi, PPP-CSP.",
  },
  {
    id: "portal-9",
    name: "First Quantum — Supplier Portal (Kansanshi, Sentinel)",
    url: "https://fqmsupplierportal.fqml.com/interest/",
    detail: "Подача EOI; годовой план закупок Kansanshi на 2026.",
  },
  {
    id: "portal-10",
    name: "KCM — Vendor Zone",
    url: "https://kcm.co.zm/vendor-zone",
    detail: "Регистрация поставщика и self-service портал.",
  },
  {
    id: "portal-11",
    name: "CEC — регистрация поставщика",
    url: "https://portal.cec.com.zm:7000/Account/Register",
    detail: "Онлайн-регистрация, закупки через собственные RFQ.",
  },
  {
    id: "portal-12",
    name: "Mopani — Commercial / план тендеров 2026",
    url: "https://mopani.com.zm/commercial/",
    detail: "Vendor Relations и 2026 Tender Plan.",
  },
  {
    id: "portal-13",
    name: "Barrick Lumwana — Suppliers",
    url: "https://www.barrick.com/English/operations/lumwana/suppliers/default.aspx",
    detail: "План закупок; портал в статусе «coming soon».",
  },
]

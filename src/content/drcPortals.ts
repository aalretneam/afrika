/** Тендерные площадки ДР Конго. Срез 17.12.2026. */
export type DrcPortal = {
  id: string
  name: string
  url: string
  detail: string
}

export const drcPortals: DrcPortal[] = [
  {
    "id": "drc-portal-1",
    "name": "Портал тендеров ARSP (субподряд в частном секторе)",
    "url": "https://appeldoffre.arsp.cd/",
    "detail": "Тендеры Kibali, Kamoa, Mutanda, MMG, KICO и др.; участвовать могут фирмы, зарегистрированные в ARSP"
  },
  {
    "id": "drc-portal-2",
    "name": "Регистрация субподрядчика в ARSP",
    "url": "https://formulaire.arsp.cd/",
    "detail": "Онлайн-форма регистрации; без неё к тендерам майнеров не допустят"
  },
  {
    "id": "drc-portal-3",
    "name": "ARMP - госзакупки",
    "url": "https://armp-rdc.cd",
    "detail": "Регулятор: правила, жалобы, публикации"
  },
  {
    "id": "drc-portal-4",
    "name": "DGCMP - контроль госзакупок",
    "url": "https://www.dgcmp.cd",
    "detail": "На 17.12.2026 сайт на техобслуживании"
  },
  {
    "id": "drc-portal-5",
    "name": "CEP-O - тендеры по воде Киншасы",
    "url": "https://www.cepordc.com/opportunites",
    "detail": "Международный тендер на водозабор на р. Конго - до 08.01.2027, 11:00 по Киншасе"
  },
  {
    "id": "drc-portal-6",
    "name": "ADPI-RDC - «Инга-3»",
    "url": "https://adpi-rdc.com/",
    "detail": "Объявления по исследованиям и консультантам; план закупок ВБ обновлён 13.10.2026"
  },
  {
    "id": "drc-portal-7",
    "name": "Всемирный банк - уведомление о закупке P513301 (OP00482140)",
    "url": "https://projects.worldbank.org/en/projects-operations/procurement-detail/OP00482140",
    "detail": "Водозабор, перекачка, SCADA, водоводы"
  },
  {
    "id": "drc-portal-8",
    "name": "Всемирный банк - план закупок «Инга-3» (P506438)",
    "url": "https://documents1.worldbank.org/curated/en/099101326080018521/pdf/P506438-800de795-6a95-492d-b999-ea4781296a5b.pdf",
    "detail": "Окт. 2025 - март 2027: оборудование, исследования, консультанты"
  },
  {
    "id": "drc-portal-9",
    "name": "Kamoa Copper - закупки",
    "url": "https://www.kamoacopper.com/en/procurement/",
    "detail": "Сначала заявка о заинтересованности (EOI), потом приглашение в тендер"
  },
  {
    "id": "drc-portal-10",
    "name": "KCC (Glencore) - портал поставщиков",
    "url": "https://suppliers.kamotocoppercompany.com/",
    "detail": "Портал для запросов цен (RFQ)"
  },
  {
    "id": "drc-portal-11",
    "name": "Mutanda Mining - поставщикам",
    "url": "https://www.mutandamining.com/en/suppliers",
    "detail": "Публичные тендеры и порядок участия"
  },
  {
    "id": "drc-portal-12",
    "name": "TFM (CMOC) - тендеры",
    "url": "https://www.tfmofficial.com/en/opportunity/tenders",
    "detail": "Тендеры TFM; вопросы - info@tfm.cmoc.com"
  },
  {
    "id": "drc-portal-13",
    "name": "ERG Africa - регистрация поставщика",
    "url": "https://www.ergafrica.com/register-to-become-a-prospective-supplier/",
    "detail": "Metalkol, Boss Mining"
  },
  {
    "id": "drc-portal-14",
    "name": "GTAI - агрегатор тендеров по ДРК",
    "url": "https://www.gtai.de/de/trade/kongo-demokratische-republik/ausschreibungen-projekte/bau-wasserfassung-am-kongo-fluss-wasserversorgung--2046000",
    "detail": "Дублирует крупные тендеры МФО (на немецком) Вторичный агрегатор."
  }
]

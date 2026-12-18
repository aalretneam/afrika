// Source: UN Comtrade. Импорт CIF в текущих USD, HS 2022.
// Карточки совпадают с demoMarkets.COD; поле buyers обогащено досье B2B 17.12.2026.
import type { CivilMarket } from './zmbMarkets'
import { demoMarkets } from './demoMarkets'

const buyers: Record<string, string> = {
  '401110':
    'CFAO Equipment RDC (шинный центр в Киншасе). Среди промышленных покупателей в досье названы Kamoa Copper, TFM, KCC, MMG Kinsevere и Congo Equipment. Прямые контакты прочих шинных дистрибьюторов, кроме CFAO, в открытых источниках не опубликованы.',
  '841370':
    'REGIDESO SA - водоканал страны. Дистрибьюторы: Davis & Shirtliff (филиал Лубумбаши) и GoShop Energy (партнёр Grundfos). Промышленный спрос - майнеры Катанги и Луалабы: Kamoa, KICO, TFM, KFM, KCC, Mutanda, Kibali, MMG Kinsevere, ERG Africa, Alphamin. Объёмы закупок каждого майнера в открытых источниках не найдены.',
  '842121':
    'REGIDESO SA. Пивовары Bracongo и Bralima. Дистрибьютор Davis & Shirtliff. Майнеры Kamoa, TFM, KCC, ERG Africa. Контакты закупок Bralima - только общие.',
  '841850':
    'Bracongo, Bralima и сеть Kin Marché. Прямые контакты закупок Bralima в открытых источниках не опубликованы.',
  '843780':
    'Midema - Minoterie de Matadi (Seaboard), крупнейший мельничный комбинат в досье. Министерство сельского хозяйства курирует переработку.',
}

export const drcMarkets: CivilMarket[] = demoMarkets.COD.map((market) => ({
  ...market,
  buyers: buyers[market.hs],
}))

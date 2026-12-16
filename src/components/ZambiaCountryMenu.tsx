import { useId, useState } from 'react'
import { AnalyticsRequest } from './AnalyticsRequest'
import { useLocale } from '../i18n/LocaleContext'
import type { MapTab } from '../types'

type PrintMode = 'onepager' | 'brief' | 'dossier' | 'market' | 'people'

type Props = {
  tab: MapTab
  watchBadge: string
  alertsOpen: boolean
  compareOpen: boolean
  onOpenTab: (tab: MapTab) => void
  onPrint: (mode: PrintMode) => void
  onToggleAlerts: () => void
  onToggleCompare: () => void
}

const TAB_ITEMS: { id: MapTab; labelKey: 'tabSocio' | 'tabTrade' | 'tabVts' | 'tabEnergy' | 'tabAgro' | 'tabLogistics' | 'tabCurrency' }[] = [
  { id: 'socio', labelKey: 'tabSocio' },
  { id: 'trade', labelKey: 'tabTrade' },
  { id: 'vts', labelKey: 'tabVts' },
  { id: 'energy', labelKey: 'tabEnergy' },
  { id: 'agro', labelKey: 'tabAgro' },
  { id: 'logistics', labelKey: 'tabLogistics' },
  { id: 'currency', labelKey: 'tabCurrency' },
]

export function ZambiaCountryMenu({
  tab,
  watchBadge,
  alertsOpen,
  compareOpen,
  onOpenTab,
  onPrint,
  onToggleAlerts,
  onToggleCompare,
}: Props) {
  const { t } = useLocale()
  const panelId = useId()
  const [open, setOpen] = useState(false)

  return (
    <div className={`zambia-menu${open ? ' is-open' : ''}`}>
      <button
        type="button"
        className={`btn zambia-menu__toggle${open ? ' is-active' : ''}`}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
      >
        {open ? 'Скрыть меню' : 'Меню страны'}
      </button>
      {open ? (
        <div id={panelId} className="zambia-menu__panel" role="region" aria-label="Меню Замбии">
          <p className="zambia-menu__hint">
            Карта уже открыта. Ниже - карточка, справки, заявка и сравнение.
          </p>

          <section className="zambia-menu__section" aria-labelledby={`${panelId}-card`}>
            <h3 id={`${panelId}-card`}>Карточка страны</h3>
            <p className="zambia-menu__note">Срез данных в боковой панели</p>
            <div className="zambia-menu__chips" role="tablist" aria-label={t('tablistAria')}>
              {TAB_ITEMS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={tab === item.id}
                  className={`btn btn--small${tab === item.id ? ' is-active' : ' btn--ghost'}`}
                  onClick={() => {
                    setOpen(false)
                    onOpenTab(item.id)
                  }}
                >
                  {t(item.labelKey)}
                </button>
              ))}
            </div>
          </section>

          <section className="zambia-menu__section" aria-labelledby={`${panelId}-briefs`}>
            <h3 id={`${panelId}-briefs`}>Справки</h3>
            <div className="zambia-menu__actions">
              <button
                type="button"
                className="btn btn--small"
                onClick={() => {
                  setOpen(false)
                  onPrint('onepager')
                }}
              >
                Краткая справка
              </button>
              <button
                type="button"
                className="btn btn--small btn--ghost"
                onClick={() => {
                  setOpen(false)
                  onPrint('brief')
                }}
              >
                Экономика и риски
              </button>
              <button
                type="button"
                className="btn btn--small btn--ghost"
                onClick={() => {
                  setOpen(false)
                  onPrint('dossier')
                }}
              >
                Медь и внешняя торговля
              </button>
              <button
                type="button"
                className="btn btn--small btn--ghost"
                onClick={() => {
                  setOpen(false)
                  onPrint('market')
                }}
              >
                Ввоз товаров
              </button>
            </div>
          </section>

          <section className="zambia-menu__section" aria-labelledby={`${panelId}-tools`}>
            <h3 id={`${panelId}-tools`}>Заявка и лента</h3>
            <div className="zambia-menu__actions">
              <AnalyticsRequest />
              <button
                type="button"
                className={`btn${alertsOpen ? ' is-active' : ''}`}
                aria-pressed={alertsOpen}
                onClick={onToggleAlerts}
              >
                {t('alertsOpen')}
                {watchBadge}
              </button>
              <button
                type="button"
                className={`btn${compareOpen ? ' is-active' : ''}`}
                aria-pressed={compareOpen}
                onClick={onToggleCompare}
              >
                {compareOpen ? t('compareOn') : t('compareOff')}
              </button>
            </div>
          </section>

          <section className="zambia-menu__section" aria-labelledby={`${panelId}-people`}>
            <h3 id={`${panelId}-people`}>Народ и обычаи</h3>
            <p className="zambia-menu__note">Люди, языки, религия и нормы для туристов и деловых партнёров</p>
            <div className="zambia-menu__actions">
              <button
                type="button"
                className="btn btn--small"
                onClick={() => {
                  setOpen(false)
                  onPrint('people')
                }}
              >
                Народ и обычаи
              </button>
            </div>
          </section>
        </div>
      ) : null}
    </div>
  )
}

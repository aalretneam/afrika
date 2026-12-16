import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { LocaleProvider } from './i18n/LocaleContext'
import { AccessProvider } from './account/Access'
import '@fontsource-variable/manrope'
import '@fontsource-variable/source-serif-4'
import './App.css'
import './index.css'
import './atlas.css'

const App = lazy(() => import('./App'))
const BusinessPage = lazy(() => import('./business/BusinessPage'))
const business = /^\/business\/?$/.test(window.location.pathname)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <LocaleProvider>
      <AccessProvider>
        <Suspense
          fallback={<p role="status">{business ? 'Загружаем рынки и проекты…' : 'Загружаем атлас…'}</p>}
        >
          {business ? <BusinessPage /> : <App />}
        </Suspense>
      </AccessProvider>
    </LocaleProvider>
  </StrictMode>,
)

import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { LocaleProvider } from './i18n/LocaleContext'
import './App.css'
import './index.css'

const App = lazy(() => import('./App'))
const BusinessPage = lazy(() => import('./business/BusinessPage'))
const business = /^\/business\/?$/.test(window.location.pathname)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <LocaleProvider>
      <Suspense fallback={<p role="status">{business ? 'Загружаем рынки и проекты…' : 'Загружаем атлас…'}</p>}>
        {business ? <BusinessPage /> : <App />}
      </Suspense>
    </LocaleProvider>
  </StrictMode>,
)

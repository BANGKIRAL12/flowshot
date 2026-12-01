import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import App from '@/App'
import { strings } from '@/lib/strings'
import '@/styles/index.css'

const rootElement = document.getElementById('root')

if (!rootElement) {
  throw new Error(strings.app.rootMissing)
}

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

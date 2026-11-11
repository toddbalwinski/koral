import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from '@/app/App'
import { ErrorBoundary } from '@/app/components/ErrorBoundary'
import '@/app/index.css'
import { installErrorReporting } from '@/lib/errorReporting'

const root = document.getElementById('root')
if (!root) throw new Error('Root element #root not found')

installErrorReporting()

createRoot(root).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)

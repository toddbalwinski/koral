import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from '@/app/App'
import { ErrorBoundary } from '@/app/components/ErrorBoundary'
import '@fontsource-variable/instrument-sans'
import '@/app/index.css'
import { applyDisplay, readDisplay } from '@/lib/display'
import { installErrorReporting } from '@/lib/errorReporting'

const root = document.getElementById('root')
if (!root) throw new Error('Root element #root not found')

installErrorReporting()
applyDisplay(readDisplay())

createRoot(root).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)

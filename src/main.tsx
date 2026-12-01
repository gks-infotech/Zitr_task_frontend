import { StrictMode } from 'react'
import React from 'react';
import { createRoot } from 'react-dom/client'
import * as Sentry from '@sentry/react'
import './lib/toast'
import './index.css'
import './responsive.css'
import App from './App.tsx'
import { continueSsoLogoutPing } from './lib/ssoLogout'
import { applyUiZoom, readUiZoom } from './lib/uiZoom'

// Restore persisted UI zoom before first paint of the app shell.
applyUiZoom(readUiZoom())

const sentryDsn = (import.meta.env.VITE_SENTRY_DSN as string | undefined)?.trim() || ''
if (sentryDsn) {
  Sentry.init({
    dsn: sentryDsn,
    environment: import.meta.env.MODE,
    integrations: [Sentry.browserTracingIntegration()],
    tracesSampleRate: 0.1,
  })
}

if (!continueSsoLogoutPing()) {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <Sentry.ErrorBoundary fallback={<p>Something went wrong.</p>}>
        <App />
      </Sentry.ErrorBoundary>
    </StrictMode>,
  )
}

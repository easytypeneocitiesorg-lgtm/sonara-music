import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { SettingsProvider } from './context/SettingsContext'
import { ToastProvider } from './context/ToastContext'
import { LibraryProvider } from './context/LibraryContext'
import { UIProvider } from './context/UIContext'
import { PlaybackProvider } from './context/PlaybackContext'
import './styles/base.css'
import './styles/layout.css'
import './styles/components.css'
import './styles/pages.css'

const container = document.getElementById('root')
const root = createRoot(container)

root.render(
  <React.StrictMode>
    <SettingsProvider>
      <ToastProvider>
        <LibraryProvider>
          <UIProvider>
            <PlaybackProvider>
              <App />
            </PlaybackProvider>
          </UIProvider>
        </LibraryProvider>
      </ToastProvider>
    </SettingsProvider>
  </React.StrictMode>
)

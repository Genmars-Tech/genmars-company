import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { isChristmas } from './season'

if (isChristmas) {
  document.querySelector('link[rel="icon"]')?.setAttribute('href', '/favicon-christmas.svg')
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

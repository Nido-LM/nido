import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { suivreClarte } from './lib/clarte'

suivreClarte()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

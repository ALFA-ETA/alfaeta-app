import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter/wght.css'
import './styles.css'
import { Saglayici } from './store'
import Shell from './Shell'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Saglayici><Shell /></Saglayici>
  </StrictMode>,
)

import { createRoot } from 'react-dom/client'
import '@liveflora/ui-kit/styles.css'
import './style.css'
import { App } from './App'

document.documentElement.dataset.theme='flora'
createRoot(document.getElementById('root')!).render(<App />)

import { createRoot } from 'react-dom/client'
import '@liveflora/ui-kit/styles.css'
import './theme.css'
import {App} from './App'

document.documentElement.dataset.theme='potion'
createRoot(document.getElementById('root')!).render(<App/>)

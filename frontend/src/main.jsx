import { StrictMode } from 'react'
import "@fontsource/noto-nastaliq-urdu/400.css";
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

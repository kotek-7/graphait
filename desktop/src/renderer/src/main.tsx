import './index.css'

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { startPersistence } from './persistence'

// 保存済みのグラフを読み込んでから画面を出す。読み込みは起動時の一回だけ。
void startPersistence().then(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>
  )
})

import './index.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { openSpace } from './persistence'

const root = createRoot(document.getElementById('root')!)
async function start(): Promise<void> {
  try {
    const { spaces, selected } = await window.spaces.list()
    const initial = await openSpace(selected)
    root.render(
      <StrictMode>
        <App spaces={spaces} initial={initial} />
      </StrictMode>
    )
  } catch {
    root.render(
      <div role="alert" className="p-4">
        Space を読み込めませんでした。 <button onClick={() => void start()}>再試行</button>
      </div>
    )
  }
}
void start()

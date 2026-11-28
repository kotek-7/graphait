import { ReactFlowProvider } from '@xyflow/react'
import { Shortcuts } from './commands/Shortcuts'
import { AppHeader } from './ui/AppHeader'
import { EnlargedView } from './ui/EnlargedView'
import { GraphCanvas } from './ui/GraphCanvas'
import { ShortcutGuide } from './ui/ShortcutGuide'
import { ZoomFooter } from './ui/ZoomFooter'

// Space の切替はまだない。当面は、デモの Space の名前を出す。
const SPACE_NAME = 'ロボ研の工具貸出'

function App(): React.JSX.Element {
  return (
    <ReactFlowProvider>
      <div className="flex h-full flex-col">
        <AppHeader spaceName={SPACE_NAME} />
        <main className="relative min-h-0 flex-1">
          <GraphCanvas />
        </main>
        <ZoomFooter />
      </div>
      <EnlargedView />
      <ShortcutGuide />
      <Shortcuts />
    </ReactFlowProvider>
  )
}

export default App

import toolLoan from './domain/fixtures/tool-loan.json'
import type { GraphNode } from './domain/node'
import { GraphCanvas } from './ui/GraphCanvas'

const demo = toolLoan as GraphNode[]

function App(): React.JSX.Element {
  return (
    <main className="h-full w-full">
      <GraphCanvas graph={demo} />
    </main>
  )
}

export default App

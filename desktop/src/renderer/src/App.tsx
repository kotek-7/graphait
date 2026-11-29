import { useEffect, useRef, useState } from 'react'
import { ReactFlowProvider } from '@xyflow/react'
import { Shortcuts } from './commands/Shortcuts'
import type { Space } from '../../preload/spaces'
import { openSpace, SpaceContext, type SpaceSession } from './persistence'
import { AppHeader } from './ui/AppHeader'
import { EnlargedView } from './ui/EnlargedView'
import { GraphCanvas } from './ui/GraphCanvas'
import { ShortcutGuide } from './ui/ShortcutGuide'
import { ZoomFooter } from './ui/ZoomFooter'

interface Props {
  spaces: Space[]
  initial: SpaceSession
}

function App({ spaces: initialList, initial }: Props): React.JSX.Element {
  const [spaces, setSpaces] = useState(initialList)
  const [session, setSession] = useState(initial)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const switching = useRef(false)
  const sessions = useRef(new Map([[initial.id, initial]]))

  useEffect(
    () =>
      window.spaces.onClose(async () => {
        await Promise.all([...sessions.current.values()].flatMap((s) => [...s.imports]))
        const queues = [...sessions.current.values()].map((s) => s.queue)
        await Promise.all(queues.map((q) => q.flush()))
        return queues.every((q) => q.status() === 'idle')
      }),
    []
  )

  async function updateSpace(target: { id: string } | { name: string } | Space): Promise<boolean> {
    if (switching.current) return false
    switching.current = true
    setBusy(true)
    setError('')
    try {
      if ('id' in target && 'name' in target) {
        const renamed = await window.spaces.rename(target.id, target.name)
        setSpaces((list) => list.map((space) => (space.id === renamed.id ? renamed : space)))
        return true
      }
      let id: string
      if ('name' in target) {
        const created = await window.spaces.create(target.name)
        setSpaces((list) => [...list, created])
        id = created.id
      } else id = target.id
      const next = sessions.current.get(id) ?? (await openSpace(id))
      await window.spaces.select(id)
      sessions.current.set(id, next)
      setSession(next)
      return true
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Space を開けませんでした。')
      return false
    } finally {
      switching.current = false
      setBusy(false)
    }
  }

  return (
    <SpaceContext.Provider key={session.id} value={session}>
      <ReactFlowProvider>
        <div className="flex h-full flex-col">
          <AppHeader spaces={spaces} busy={busy} error={error} updateSpace={updateSpace} />
          <main className="relative min-h-0 flex-1">
            <GraphCanvas />
          </main>
          <ZoomFooter />
        </div>
        <EnlargedView />
        <ShortcutGuide />
        <Shortcuts />
      </ReactFlowProvider>
    </SpaceContext.Provider>
  )
}
export default App

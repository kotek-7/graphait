import { useEffect, useRef } from 'react'
import { useReactFlow, useViewportStore } from '@xyflow/react'
import type { NodeId } from '../domain/node'
import { useSpace } from '../persistence'
import { zoomAt } from '../ui/viewport'
import { registry } from './commands'
import type { CommandContext } from './context'
import { dispatchKey, isEditableTarget } from './dispatch'
import { useGuideStore } from './guideStore'
import type { Scope } from './registry'

const readerDialog = (): HTMLDialogElement | null =>
  document.querySelector<HTMLDialogElement>('dialog[data-reader][open]')

const motion = (): ScrollBehavior =>
  matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'

function focusNodeInput(id: NodeId): boolean {
  const node = `.react-flow__node[data-id="${id}"]`
  const field = document.querySelector<HTMLElement>(
    `${node} textarea:not(:disabled), ${node} input[type="text"]:not(:disabled)`
  )
  if (!field) return false
  field.focus({ preventScroll: true })
  return true
}

// いま有効な場面。ガイドや拡大表示を開いている間は、その場面の操作だけを受ける。
function currentScope(graph: CommandContext['graph']): Scope {
  if (useGuideStore.getState().open) return 'guide'
  return graph.getState().enlarged !== null ? 'reader' : 'graph'
}

// キー入力を受けて、登録されたコマンドを実行する。画面には何も描かない。
export function Shortcuts(): null {
  const { store } = useSpace()
  const { getViewport, setViewport, fitView } = useReactFlow()
  const width = useViewportStore((state) => state.width)
  const height = useViewportStore((state) => state.height)
  const context = useRef<CommandContext | null>(null)

  useEffect(() => {
    const center = { x: width / 2, y: height / 2 }
    context.current = {
      graph: store,
      view: {
        pan: (dx, dy) => {
          const viewport = getViewport()
          void setViewport({ ...viewport, x: viewport.x + dx, y: viewport.y + dy })
        },
        zoomBy: (factor) => void setViewport(zoomAt(getViewport(), factor, center)),
        zoomReset: () => {
          const viewport = getViewport()
          void setViewport(zoomAt(viewport, 1 / viewport.zoom, center))
        },
        fit: (ids) =>
          void fitView({
            nodes: ids?.map((id) => ({ id: String(id) })),
            padding: ids ? 0.3 : 0.12,
            duration: 200
          }),
        size: () => ({ width, height })
      },
      reader: {
        scrollBy: (pixels) => readerDialog()?.scrollBy({ top: pixels, behavior: motion() }),
        scrollTo: (edge) =>
          readerDialog()?.scrollTo({
            top: edge === 'top' ? 0 : (readerDialog()?.scrollHeight ?? 0),
            behavior: motion()
          }),
        height: () => readerDialog()?.clientHeight ?? 0
      },
      guide: {
        toggle: () => useGuideStore.getState().toggle(),
        close: () => useGuideStore.getState().close()
      },
      focusNodeInput,
      editing: () => isEditableTarget(document.activeElement),
      blur: () => (document.activeElement as HTMLElement | null)?.blur()
    }
  }, [store, getViewport, setViewport, fitView, width, height])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (!context.current || document.querySelector('[popover]:popover-open')) return
      dispatchKey(event, registry, currentScope(context.current.graph), context.current)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  return null
}

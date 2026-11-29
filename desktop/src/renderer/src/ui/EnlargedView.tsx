import { useEffect, useRef } from 'react'
import { useGraphStore } from '../persistence'
import { Answer } from './Answer'
import { DocumentContent } from './DocumentControls'
import { FollowUp } from './FollowUp'
import { Icon } from './Icon'
import { ghostButtonClass } from './styles'

// ノードを拡大して全文を読む。文字はグラフの倍率が 100% のときと同じ大きさで表示する。
export function EnlargedView(): React.JSX.Element {
  const id = useGraphStore((state) => state.enlarged)
  const node = useGraphStore((state) => state.nodes.find((candidate) => candidate.id === id))
  const preview = useGraphStore((state) => (id === null ? '' : state.answerPreviews[id]))
  const isDocument = useGraphStore((state) => state.readingDocument)
  const enlarge = useGraphStore((state) => state.enlarge)
  const dialog = useRef<HTMLDialogElement>(null)
  const open = node !== undefined

  useEffect(() => {
    const element = dialog.current
    if (!element) return
    if (open && !element.open) {
      element.showModal()
      element.scrollTop = 0
    } else if (!open && element.open) {
      element.close()
    }
  }, [open])

  return (
    <dialog
      ref={dialog}
      data-reader
      className="m-auto max-h-[80dvh] w-[min(860px,86vw)] overflow-auto rounded-lg border border-card-line shadow-overlay bg-card p-0 text-ink backdrop:bg-black/40"
      onClose={() => enlarge(null)}
      onClick={(event) => {
        if (event.target === event.currentTarget) enlarge(null)
      }}
    >
      {node && (
        <div data-document-node>
          <header
            className={`sticky top-0 z-10 flex items-center gap-2 px-2.5 py-1.5 ${isDocument ? 'bg-document-surface' : 'bg-bar'}`}
          >
            <Icon
              name={isDocument ? 'document' : 'prompt'}
              className="size-3.5 text-ink-question"
            />
            <small className="font-mono text-[11px] tracking-[0.08em] font-semibold text-ink-question tabular-nums">
              #{String(node.id).padStart(2, '0')}
            </small>
            {isDocument && <span className="text-xs text-document">設計文書</span>}
            <button
              type="button"
              title="グラフに戻る"
              aria-label="グラフに戻る"
              className={`ml-auto ${ghostButtonClass}`}
              onClick={() => enlarge(null)}
            >
              <Icon name="collapse" />
            </button>
          </header>
          <div className="flex flex-col gap-3 p-[clamp(16px,3vw,36px)]">
            {isDocument ? (
              <DocumentContent node={node} />
            ) : (
              <>
                <p className="border-b border-divider pb-2.5 text-[0.87em] leading-[1.55] font-medium whitespace-pre-wrap text-ink-question">
                  {node.instruction}
                </p>
                <Answer source={node.output || preview || ''} label="AI の回答" />
                <FollowUp node={node} onSent={() => enlarge(null)} />
              </>
            )}
          </div>
        </div>
      )}
    </dialog>
  )
}

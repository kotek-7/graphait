import { useEffect, useRef } from 'react'
import { conversationPath } from '../domain/conversation'
import type { GraphNode, NodeId } from '../domain/node'
import { useGraphStore, useSpace } from '../persistence'
import { Answer } from './Answer'
import { Icon } from './Icon'
import { ReadingPreview } from './ReadingPreview'
import { buttonClass } from './styles'

function focusOtherFace(button: HTMLButtonElement, selector: string): void {
  if (document.activeElement !== button) return
  const card = button.closest('[data-document-node]')
  requestAnimationFrame(() =>
    card?.querySelector<HTMLButtonElement>(selector)?.focus({ preventScroll: true })
  )
}

export function DocumentButton({ node }: { node: GraphNode }): React.JSX.Element {
  const { store } = useSpace()
  const preview = useRef<{ route: Map<NodeId, number>; cancel: () => void } | null>(null)
  useEffect(() => () => preview.current?.cancel(), [])
  const label = node.artifact ? '設計文書を開く' : '設計文書を作成'

  function open(button: HTMLButtonElement): void {
    const { nodes } = store.getState()
    if (preview.current && preview.current.route === store.getState().documentRoute) return
    preview.current?.cancel()
    const depth = new Map<NodeId, number>()
    try {
      for (const turn of conversationPath(node, (id) =>
        nodes.find((candidate) => candidate.id === id)
      )) {
        depth.set(turn.id, Math.max(0, ...turn.parents.map((id) => (depth.get(id) ?? 0) + 1)))
      }
    } catch {
      // 履歴のエラーは文書面で表示する。
      depth.set(node.id, 0)
    }
    const levels = depth.get(node.id) ?? 0
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    const step = reduced || !levels ? 0 : Math.min(160, 540 / levels)
    const route = new Map([...depth].map(([id, level]) => [id, Math.max(0, level - 1) * step]))
    store.setState({ documentRoute: route })
    const timer = window.setTimeout(
      () => {
        preview.current = null
        if (store.getState().documentRoute !== route) return
        store.setState({ documentRoute: null })
        focusOtherFace(button, '[data-document-back]')
        store.getState().flip(node.id)
      },
      reduced ? 160 : levels * step + 260
    )
    preview.current = {
      route,
      cancel: () => {
        clearTimeout(timer)
        if (store.getState().documentRoute === route) store.setState({ documentRoute: null })
      }
    }
  }

  return (
    <button
      type="button"
      data-document-open
      title={label}
      aria-label={label}
      className={`nodrag grid size-[33px] shrink-0 place-items-center rounded border hover:bg-button-hover ${node.artifact ? 'border-document bg-document-surface text-document' : 'border-button-line text-ink'}`}
      onClick={(event) => open(event.currentTarget)}
    >
      <Icon name="document" />
    </button>
  )
}

export function DocumentFace({
  node,
  preview = false
}: {
  node: GraphNode
  preview?: boolean
}): React.JSX.Element {
  const { store } = useSpace()
  const busy = useGraphStore((state) => state.pending.includes(node.id))
  const error = useGraphStore((state) => state.errors[node.id])
  const article = node.artifact && <Answer source={node.artifact.markdown} label="設計文書" />
  function download(): void {
    if (!node.artifact) return
    const url = URL.createObjectURL(
      new Blob([node.artifact.markdown], { type: 'text/markdown;charset=utf-8' })
    )
    const link = document.createElement('a')
    link.href = url
    link.download = `graphait-node-${node.id}.md`
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  return (
    <div className="document-face flex h-full flex-col gap-2">
      {article &&
        (preview ? (
          <ReadingPreview
            maxHeight="100%"
            label="設計文書の続きを読む"
            onExpand={() => store.getState().enlarge(node.id)}
          >
            {article}
          </ReadingPreview>
        ) : (
          article
        ))}
      <div className="mt-auto flex items-center justify-end gap-1.5">
        {busy && (
          <span role="status" className="mr-auto text-xs text-ink-muted">
            設計文書を作成中…
          </span>
        )}
        {error && (
          <>
            <span role="alert" className="mr-auto text-xs text-error">
              {error}
            </span>
            <button
              type="button"
              className={`nodrag ${buttonClass}`}
              onClick={() => void store.getState().generateDocument(node.id)}
            >
              再試行
            </button>
          </>
        )}
        {article && (
          <button
            type="button"
            className={`nodrag ${buttonClass}`}
            title="Markdown を保存"
            aria-label="Markdown を保存"
            onClick={download}
          >
            ↓
          </button>
        )}
        <button
          type="button"
          data-document-back
          className={`nodrag ${buttonClass}`}
          title="回答に戻る"
          aria-label="回答に戻る"
          onClick={(event) => {
            focusOtherFace(event.currentTarget, '[data-document-open]')
            store.getState().flip(node.id)
          }}
        >
          ↶
        </button>
      </div>
    </div>
  )
}

import { ActivityLog } from './ActivityLog'
import { conversationPath } from '../domain/conversation'
import type { GraphNode, NodeId } from '../domain/node'
import { useGraphStore, useSpace } from '../persistence'
import { Answer } from './Answer'
import { Icon } from './Icon'
import { ReadingPreview } from './ReadingPreview'
import { buttonClass } from './styles'
import { ShipButton } from './ShipContent'
import { Tooltip } from './Tooltip'

export function DocumentButton({ node }: { node: GraphNode }): React.JSX.Element {
  const { store } = useSpace()
  const label = node.artifact ? '設計文書を開く' : '設計文書を出力'

  function open(): void {
    const { nodes } = store.getState()
    if (store.getState().documentRoute?.target === node.id) return
    const depth = new Map<NodeId, number>()
    try {
      for (const turn of conversationPath(node, (id) =>
        nodes.find((candidate) => candidate.id === id)
      )) {
        depth.set(turn.id, Math.max(0, ...turn.parents.map((id) => (depth.get(id) ?? 0) + 1)))
      }
    } catch {
      // 履歴のエラーは文書ノードに表示する。
      depth.set(node.id, 0)
    }
    const levels = depth.get(node.id) ?? 0
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    const step = reduced || !levels ? 0 : Math.min(160, 540 / levels)
    const route = new Map([...depth].map(([id, level]) => [id, Math.max(0, level - 1) * step]))
    store.setState({
      enlarged: null,
      documentRoute: {
        target: node.id,
        delays: route,
        duration: reduced ? 160 : levels * step + 260
      }
    })
  }

  return (
    <Tooltip label={label}>
      <button
        type="button"
        data-document-open
        aria-label={label}
        className={`nodrag grid size-[33px] shrink-0 place-items-center rounded border hover:bg-button-hover ${node.artifact ? 'border-document bg-document-surface text-document' : 'border-button-line text-ink'}`}
        onClick={open}
      >
        <Icon name="document" />
      </button>
    </Tooltip>
  )
}

export function DocumentContent({
  node,
  preview = false
}: {
  node: GraphNode
  preview?: boolean
}): React.JSX.Element {
  const { store } = useSpace()
  const busy = useGraphStore((state) => state.pendingDocuments.includes(node.id))
  const error = useGraphStore((state) => state.errors[node.id])
  const partial = useGraphStore((state) => state.documentPreviews[node.id])
  const markdown = node.artifact?.markdown ?? partial
  const article = markdown && <Answer source={markdown} label="設計文書" />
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
    <div className="flex flex-col gap-2">
      {busy && <ActivityLog id={node.id} document compact={preview} />}
      {article &&
        (preview ? (
          <ReadingPreview
            maxHeight={320}
            label="設計文書の続きを読む"
            onExpand={() => store.getState().enlarge(node.id, true)}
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
        {node.artifact && <ShipButton node={node} document />}
        {node.artifact && (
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
      </div>
    </div>
  )
}

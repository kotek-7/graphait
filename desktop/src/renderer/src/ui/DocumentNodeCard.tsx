import { Handle, Position, type Node, type NodeProps } from '@xyflow/react'
import { CARD_WIDTH } from '../domain/layout'
import type { GraphNode } from '../domain/node'
import { useGraphStore } from '../persistence'
import { DocumentContent } from './DocumentControls'
import { Icon } from './Icon'
import { ghostButtonClass } from './styles'
import { Tooltip } from './Tooltip'

export type DocumentFlowNode = Node<{ chat: GraphNode }, 'document'>

export function DocumentNodeCard({
  data: { chat }
}: NodeProps<DocumentFlowNode>): React.JSX.Element {
  const enlarge = useGraphStore((state) => state.enlarge)
  return (
    <article
      aria-label={`ノード ${chat.id} の設計文書`}
      style={{ width: CARD_WIDTH }}
      className="document-card relative rounded-xl border border-document bg-card shadow-card"
    >
      <Handle
        type="target"
        position={Position.Top}
        isConnectable={false}
        className="bg-document!"
      />
      <Handle
        type="source"
        position={Position.Bottom}
        isConnectable={false}
        className="bg-document!"
      />
      <header className="flex cursor-grab items-center gap-2 rounded-t-[11px] border-b border-divider bg-document-surface px-2.5 py-1.5 text-document">
        <Icon name="document" />
        <span className="text-xs">設計文書</span>
        <small className="ui-digits font-mono text-[11px]">
          #{String(chat.id).padStart(2, '0')}
        </small>
        <Tooltip label="全画面表示" placement="bottom">
          <button
            type="button"
            aria-label="全画面表示"
            aria-haspopup="dialog"
            className={`nodrag ml-auto ${ghostButtonClass}`}
            onClick={() => enlarge(chat.id, true)}
          >
            <Icon name="expand" />
          </button>
        </Tooltip>
      </header>
      <div className="p-[13px]">
        <DocumentContent node={chat} preview />
      </div>
    </article>
  )
}

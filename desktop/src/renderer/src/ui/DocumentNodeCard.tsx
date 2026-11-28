import { Handle, Position, type Node, type NodeProps } from '@xyflow/react'
import { CARD_WIDTH } from '../domain/layout'
import type { GraphNode } from '../domain/node'
import { useGraphStore } from '../persistence'
import { DocumentContent } from './DocumentControls'
import { Icon } from './Icon'
import { ghostButtonClass } from './styles'

export type DocumentFlowNode = Node<{ chat: GraphNode }, 'document'>

export function DocumentNodeCard({
  data: { chat }
}: NodeProps<DocumentFlowNode>): React.JSX.Element {
  const enlarge = useGraphStore((state) => state.enlarge)
  return (
    <article
      aria-label={`ノード ${chat.id} の設計文書`}
      style={{ width: CARD_WIDTH }}
      className="document-card relative rounded-[7px] border border-[#9c7d61] bg-card shadow-[0_4px_12px_#0004]"
    >
      <Handle
        type="target"
        position={Position.Top}
        isConnectable={false}
        className="bg-[#edbf8a]!"
      />
      <header className="flex cursor-grab items-center gap-2 rounded-t-[6px] bg-[#635443] px-2.5 py-1.5 text-[#f0d4ac]">
        <Icon name="document" />
        <span className="text-xs">設計文書</span>
        <small className="font-mono text-[11px]">#{String(chat.id).padStart(2, '0')}</small>
        <button
          type="button"
          title="設計文書を拡大"
          aria-label="設計文書を拡大"
          aria-haspopup="dialog"
          className={`nodrag ml-auto ${ghostButtonClass}`}
          onClick={() => enlarge(chat.id, true)}
        >
          <Icon name="expand" />
        </button>
      </header>
      <div className="p-[13px]">
        <DocumentContent node={chat} preview />
      </div>
    </article>
  )
}

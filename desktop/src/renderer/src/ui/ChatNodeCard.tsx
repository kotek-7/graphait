import { Handle, Position, type Node, type NodeProps } from '@xyflow/react'
import type { GraphNode } from '../domain/node'
import { Answer } from './Answer'

export type ChatFlowNode = Node<{ chat: GraphNode }, 'chat'>

export const CARD_WIDTH = 480

// 上が入力ソケット（参照元）、下が出力ソケット。回答本文を最も読みやすくし、指示は控えめに置く。
export function ChatNodeCard({ data, selected }: NodeProps<ChatFlowNode>): React.JSX.Element {
  const { chat } = data
  return (
    <article
      style={{ width: CARD_WIDTH }}
      className={`flex flex-col gap-3 rounded-lg border bg-white p-4 shadow-sm dark:bg-zinc-900 ${
        selected
          ? 'border-blue-500 ring-2 ring-blue-500/40'
          : 'border-zinc-300 dark:border-zinc-700'
      }`}
    >
      {chat.parents.length > 0 && (
        <Handle type="target" position={Position.Top} isConnectable={false} />
      )}
      <header className="text-xs font-medium text-zinc-500 tabular-nums dark:text-zinc-400">
        #{String(chat.id).padStart(2, '0')}
      </header>
      <p className="nodrag cursor-text text-sm leading-relaxed font-medium whitespace-pre-wrap text-zinc-600 select-text dark:text-zinc-300">
        {chat.instruction}
      </p>
      <Answer source={chat.output} label="AI の回答" />
      <Handle type="source" position={Position.Bottom} isConnectable={false} />
    </article>
  )
}

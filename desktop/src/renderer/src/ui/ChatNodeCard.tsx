import { Handle, Position, type Node, type NodeProps } from '@xyflow/react'
import { CARD_WIDTH } from '../domain/layout'
import type { GraphNode } from '../domain/node'
import { useGraphStore } from '../store/graphStore'
import { Answer } from './Answer'
import { DraftEditor } from './DraftEditor'
import { FollowUp } from './FollowUp'
import { Icon } from './Icon'

export type ChatFlowNode = Node<{ chat: GraphNode }, 'chat'>

type MergeRole = 'none' | 'origin' | 'picked' | 'candidate'

// 上が入力ソケット（参照元）、下が出力ソケット。回答本文を最も読みやすくし、指示は控えめに置く。
// 回答のない下書きは破線で示し、出力ソケットを持たない。
// 参照元を選んでいる間は、カードの中身を操作できなくし、回答済みのカードを丸ごと選択ボタンにする。
export function ChatNodeCard({ data, selected }: NodeProps<ChatFlowNode>): React.JSX.Element {
  const { chat } = data
  const draft = !chat.output
  const role = useGraphStore((state): MergeRole => {
    if (state.merge === null) return 'none'
    if (state.merge.origin === chat.id) return 'origin'
    return state.merge.sources.includes(chat.id) ? 'picked' : 'candidate'
  })
  const toggleMergeSource = useGraphStore((state) => state.toggleMergeSource)
  const busy = useGraphStore((state) => state.pending.includes(chat.id))
  const error = useGraphStore((state) => state.errors[chat.id])
  const picking = role !== 'none'

  const border =
    role === 'origin'
      ? 'border-amber-500 ring-2 ring-amber-500/40'
      : role === 'picked'
        ? 'border-blue-500 ring-2 ring-blue-500/40'
        : selected
          ? 'border-blue-500 ring-2 ring-blue-500/40'
          : draft
            ? 'border-dashed border-amber-500/70'
            : 'border-zinc-300 dark:border-zinc-700'

  return (
    <article
      style={{ width: CARD_WIDTH }}
      className={`relative rounded-lg border bg-white shadow-sm dark:bg-zinc-900 ${border} ${
        picking && draft ? 'opacity-50' : ''
      }`}
    >
      {chat.parents.length > 0 && (
        <Handle type="target" position={Position.Top} isConnectable={false} />
      )}
      <div inert={picking} className="flex flex-col gap-3 p-4">
        <header
          className={`flex items-center gap-1.5 text-xs font-medium tabular-nums ${
            draft ? 'text-amber-600 dark:text-amber-400' : 'text-zinc-500 dark:text-zinc-400'
          }`}
        >
          {busy && (
            <Icon name="wait" className="size-3.5 animate-spin motion-reduce:animate-none" />
          )}
          #{String(chat.id).padStart(2, '0')}
        </header>
        {draft ? (
          <DraftEditor node={chat} busy={busy} />
        ) : (
          <p className="nodrag cursor-text text-sm leading-relaxed font-medium whitespace-pre-wrap text-zinc-600 select-text dark:text-zinc-300">
            {chat.instruction}
          </p>
        )}
        {error && (
          <p role="alert" className="text-sm text-amber-700 dark:text-amber-300">
            {error}
          </p>
        )}
        {!draft && <Answer source={chat.output} label="AI の回答" />}
        <FollowUp node={chat} />
      </div>
      {(role === 'candidate' || role === 'picked') && !draft && (
        <button
          type="button"
          aria-pressed={role === 'picked'}
          aria-label={`ノード ${chat.id} を参照元に選ぶ`}
          title="参照元に選ぶ"
          className="nodrag absolute inset-0 cursor-pointer rounded-lg hover:bg-blue-500/5"
          onClick={(event) => {
            event.stopPropagation()
            toggleMergeSource(chat.id)
          }}
        >
          <span
            className={`absolute top-3 right-3 grid size-6 place-items-center rounded-full border ${
              role === 'picked'
                ? 'border-blue-500 bg-blue-500 text-white'
                : 'border-zinc-400 bg-white text-transparent dark:bg-zinc-900'
            }`}
          >
            <Icon name="check" className="size-3.5" />
          </span>
        </button>
      )}
      {!draft && <Handle type="source" position={Position.Bottom} isConnectable={false} />}
    </article>
  )
}

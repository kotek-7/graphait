import { Handle, Position, type Node, type NodeProps } from '@xyflow/react'
import { CARD_WIDTH } from '../domain/layout'
import type { GraphNode } from '../domain/node'
import { useGraphStore } from '../persistence'
import { Answer } from './Answer'
import { DocumentFace } from './DocumentControls'
import { DraftEditor } from './DraftEditor'
import { FollowUp } from './FollowUp'
import { Icon } from './Icon'
import { ReadingPreview } from './ReadingPreview'
import { ghostButtonClass } from './styles'

export type ChatFlowNode = Node<{ chat: GraphNode }, 'chat'>

type MergeRole = 'none' | 'origin' | 'picked' | 'candidate'

const socket = 'size-[15px]! border-2! border-socket-ring! bg-socket!'

// 上が入力ソケット（参照元）、下が出力ソケット。見出しの帯は、掴んで動かす持ち手を兼ねる。
// 回答本文を最も読みやすくし、指示は小さく灰色にして区切り線の上に置く。長い文章は切って、
// 「…」から全文を開く。回答のない下書きは見出しの帯をインディゴで色付けし、出力ソケットを持たない。
// 参照元を選んでいる間は、カードの中身を操作できなくし、回答済みのカードを丸ごと選択ボタンにする。
export function ChatNodeCard({ data, selected }: NodeProps<ChatFlowNode>): React.JSX.Element {
  const { chat } = data
  const draft = !chat.output
  const role = useGraphStore((state): MergeRole => {
    if (state.merge === null) return 'none'
    if (state.merge.origin === chat.id) return 'origin'
    return state.merge.sources.includes(chat.id) ? 'picked' : 'candidate'
  })
  // ポインターが乗っているノードから見て、参照元にあたるか。
  const isSource = useGraphStore(
    (state) =>
      state.traced !== null &&
      (state.nodes.find((node) => node.id === state.traced)?.parents.includes(chat.id) ?? false)
  )
  const busy = useGraphStore((state) => state.pending.includes(chat.id))
  const error = useGraphStore((state) => state.errors[chat.id])
  const toggleMergeSource = useGraphStore((state) => state.toggleMergeSource)
  const trace = useGraphStore((state) => state.trace)
  const enlarge = useGraphStore((state) => state.enlarge)
  const flipped = useGraphStore((state) => state.flipped.includes(chat.id))
  const onRoute = useGraphStore((state) => state.documentRoute?.has(chat.id))
  const picking = role !== 'none'

  const outline =
    role === 'origin'
      ? 'outline-2 outline-select-active'
      : role === 'picked'
        ? 'outline-2 outline-pick'
        : selected
          ? 'outline-1 outline-select'
          : ''

  return (
    <article
      data-document-node
      style={{ width: CARD_WIDTH }}
      className={`relative rounded-xl border bg-card shadow-card ${
        onRoute ? 'border-document' : isSource ? 'border-source' : 'border-card-line'
      } ${outline} ${picking && draft ? 'opacity-50' : ''}`}
      onPointerEnter={() => trace(chat.id)}
      onPointerLeave={() => trace(null)}
      onFocus={() => trace(chat.id)}
      onBlur={() => trace(null)}
    >
      {chat.parents.length > 0 && (
        <Handle type="target" position={Position.Top} isConnectable={false} className={socket} />
      )}
      <div inert={picking}>
        <header
          className={`flex cursor-grab items-center gap-2 rounded-t-[11px] border-b border-divider px-2.5 py-1.5 ${
            draft ? 'bg-bar-draft' : flipped ? 'bg-document-surface' : 'bg-bar'
          }`}
        >
          <Icon
            name={busy ? 'wait' : 'prompt'}
            className={`size-3.5 text-ink-question ${busy ? 'animate-spin motion-reduce:animate-none' : ''}`}
          />
          <small className="font-mono text-[11px] tracking-[0.08em] font-semibold text-ink-question tabular-nums">
            #{String(chat.id).padStart(2, '0')}
          </small>
          {flipped && <span className="text-xs font-medium text-document">設計文書</span>}
          {!draft && (
            <button
              type="button"
              title="ノードを拡大"
              aria-label="ノードを拡大"
              aria-haspopup="dialog"
              className={`nodrag ml-auto ${ghostButtonClass}`}
              onClick={() => enlarge(chat.id)}
            >
              <Icon name="expand" />
            </button>
          )}
        </header>
        <div className="relative perspective-[1200px]">
          <div
            inert={flipped}
            className={`flex flex-col gap-3 p-[13px] backface-hidden motion-safe:transition-transform motion-safe:duration-[280ms] ${flipped ? '-rotate-y-180' : ''}`}
          >
            {draft ? (
              <DraftEditor node={chat} busy={busy} />
            ) : (
              <>
                <ReadingPreview
                  maxHeight={250}
                  label="指示の続きを読む"
                  onExpand={() => enlarge(chat.id)}
                >
                  <p className="nodrag cursor-text border-b border-divider pb-2.5 text-[0.87em] leading-[1.55] font-medium whitespace-pre-wrap text-ink-question select-text">
                    {chat.instruction}
                  </p>
                </ReadingPreview>
                <ReadingPreview
                  maxHeight={320}
                  label="回答の続きを読む"
                  onExpand={() => enlarge(chat.id)}
                >
                  <Answer source={chat.output} label="AI の回答" />
                </ReadingPreview>
              </>
            )}
            {error && draft && (
              <p role="alert" className="text-error">
                {error}
              </p>
            )}
            <FollowUp node={chat} />
          </div>
          {flipped && (
            <div className="absolute inset-0 p-[13px]">
              <DocumentFace node={chat} preview />
            </div>
          )}
        </div>
      </div>
      {(role === 'candidate' || role === 'picked') && !draft && (
        <button
          type="button"
          aria-pressed={role === 'picked'}
          aria-label={`ノード ${chat.id} を参照元に選ぶ`}
          title="参照元に選ぶ"
          className="nodrag absolute inset-0 cursor-pointer rounded-xl hover:bg-pick/10"
          onClick={(event) => {
            event.stopPropagation()
            toggleMergeSource(chat.id)
          }}
        >
          <span
            className={`absolute top-2.5 right-3 grid size-6 place-items-center rounded-full border ${
              role === 'picked'
                ? 'border-pick bg-pick text-white'
                : 'border-field-line bg-card text-transparent'
            }`}
          >
            <Icon name="check" className="size-3.5" />
          </span>
        </button>
      )}
      {!draft && (
        <Handle
          type="source"
          position={Position.Bottom}
          isConnectable={false}
          className={`${socket} ${isSource ? 'bg-source!' : ''}`}
        />
      )}
    </article>
  )
}

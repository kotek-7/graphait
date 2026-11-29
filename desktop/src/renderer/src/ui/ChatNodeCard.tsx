import { ActivityLog } from './ActivityLog'
import { Handle, Position, type Node, type NodeProps } from '@xyflow/react'
import { CARD_WIDTH } from '../domain/layout'
import type { GraphNode } from '../domain/node'
import { useGraphStore } from '../persistence'
import { Answer } from './Answer'
import { DraftEditor } from './DraftEditor'
import { ShipContent } from './ShipContent'
import { FileContent } from './FileContent'
import { FollowUp } from './FollowUp'
import { Icon } from './Icon'
import { ReadingPreview } from './ReadingPreview'
import { ghostButtonClass } from './styles'
import { Tooltip } from './Tooltip'
import { useWireStore } from './wireStore'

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
  const wireKind = useWireStore((state) =>
    state.wire?.target === chat.id ? state.wire.kind : null
  )
  const retryShip = useGraphStore((s) => s.runShipStep)
  const busy = useGraphStore((state) => state.pending.includes(chat.id))
  const preview = useGraphStore((state) => state.answerPreviews[chat.id])
  const answer = chat.output || preview
  const error = useGraphStore((state) => state.errors[chat.id])
  const toggleMergeSource = useGraphStore((state) => state.toggleMergeSource)
  const trace = useGraphStore((state) => state.trace)
  const enlarge = useGraphStore((state) => state.enlarge)
  const deleteDrafts = useGraphStore((state) => state.deleteDrafts)
  const onRoute = useGraphStore((state) => state.documentRoute?.delays.has(chat.id))
  const picking = role !== 'none'

  // 線を引いている間は、落とし先になるカードを強調する。
  const outline =
    wireKind !== null
      ? 'outline-2 outline-accent'
      : role === 'origin'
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
      className={`${chat.shipStep ? 'ship-card' : ''} relative rounded-xl border bg-card shadow-card ${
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
            draft ? 'bg-bar-draft' : 'bg-bar'
          }`}
        >
          <Icon
            name={
              busy
                ? 'wait'
                : chat.snapshot || chat.shipStep === 'implementation'
                  ? 'ship'
                  : chat.file || chat.shipStep === 'design'
                    ? 'document'
                    : 'prompt'
            }
            className={`size-3.5 text-ink-question ${busy ? 'animate-spin motion-reduce:animate-none' : ''}`}
          />
          <small className="ui-digits font-mono text-[11px] tracking-[0.08em] font-semibold text-ink-question tabular-nums">
            #{String(chat.id).padStart(2, '0')}
          </small>
          {answer || busy ? (
            <Tooltip label="全画面表示" placement="bottom">
              <button
                type="button"
                aria-label="全画面表示"
                aria-haspopup="dialog"
                className={`nodrag ml-auto ${ghostButtonClass}`}
                onClick={() => enlarge(chat.id)}
              >
                <Icon name="expand" />
              </button>
            </Tooltip>
          ) : (
            !busy && (
              <Tooltip label="削除（Delete）" placement="bottom">
                <button
                  type="button"
                  aria-label="削除"
                  className={`nodrag ml-auto ${ghostButtonClass}`}
                  onClick={() => deleteDrafts([chat.id])}
                >
                  <Icon name="trash" />
                </button>
              </Tooltip>
            )
          )}
        </header>
        <div className="flex flex-col gap-3 p-[13px]">
          {busy && <ActivityLog id={chat.id} compact />}
          {chat.snapshot ? (
            <ShipContent node={chat} />
          ) : chat.shipStep === 'design' && chat.output ? (
            <ReadingPreview
              maxHeight={300}
              label="設計文書の続きを読む"
              onExpand={() => enlarge(chat.id)}
            >
              <Answer source={chat.output} label="設計文書" />
            </ReadingPreview>
          ) : chat.shipStep ? (
            <div role="status">
              {busy && preview ? (
                <pre className="max-h-32 overflow-hidden whitespace-pre-wrap text-xs">
                  {preview.slice(-1200)}
                </pre>
              ) : busy ? (
                chat.shipStep === 'design' ? (
                  '設計文書を作成中…'
                ) : (
                  '実装中…'
                )
              ) : (
                <button className="nodrag" onClick={() => void retryShip(chat.id)}>
                  再試行
                </button>
              )}
            </div>
          ) : chat.file ? (
            <ReadingPreview
              maxHeight={320}
              label="ファイルの詳細を開く"
              onExpand={() => enlarge(chat.id)}
            >
              <FileContent file={chat.file} />
            </ReadingPreview>
          ) : draft ? (
            <DraftEditor node={chat} busy={busy} />
          ) : (
            <ReadingPreview
              maxHeight={250}
              label="指示の続きを読む"
              onExpand={() => enlarge(chat.id)}
            >
              <p className="nodrag cursor-text border-b border-divider pb-2.5 text-[0.87em] leading-[1.55] font-medium whitespace-pre-wrap text-ink-question select-text">
                {chat.instruction}
              </p>
            </ReadingPreview>
          )}
          {!chat.shipStep && !chat.file && answer && (
            <ReadingPreview
              maxHeight={320}
              label="回答の続きを読む"
              onExpand={() => enlarge(chat.id)}
            >
              <Answer source={answer} label="AI の回答" />
            </ReadingPreview>
          )}
          {error && draft && (
            <p role="alert" className="text-error">
              {error}
            </p>
          )}
          {(!chat.shipStep || chat.output) && <FollowUp node={chat} />}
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
          isConnectable={!picking}
          className={`${socket} cursor-crosshair hover:bg-accent! ${isSource ? 'bg-source!' : ''}`}
        />
      )}
    </article>
  )
}

import type { GraphNode } from '../domain/node'
import { useGraphStore } from '../persistence'
import { ShipButton } from './ShipContent'
import { DocumentButton } from './DocumentControls'
import { Icon } from './Icon'
import { buttonClass, fieldClass } from './styles'
import { Tooltip } from './Tooltip'

// 回答の下に次の指示を書き、Enter で子ノードを足して回答を生成する。回答が届くまでは入力できない。
// 左の数字は参照する回答の件数。右の選択ボタンは、ほかの回答も参照元に選んで子を作る（合流）。
// 入力中の指示は合流の確定まで残る。
export function FollowUp({
  node,
  onSent
}: {
  node: GraphNode
  onSent?: () => void
}): React.JSX.Element {
  const text = useGraphStore((state) => state.followUps[node.id] ?? '')
  const setFollowUp = useGraphStore((state) => state.setFollowUp)
  const send = useGraphStore((state) => state.send)
  const startMerge = useGraphStore((state) => state.startMerge)
  const disabled = !node.output

  function submit(): void {
    const instruction = text.trim()
    if (!instruction || disabled) return
    setFollowUp(node.id, '')
    send([node.id], instruction)
    onSent?.()
  }

  return (
    <div className="flex items-center gap-2">
      <span
        role="img"
        aria-label={`参照する回答は${node.parents.length}件`}
        className="inline-flex items-center gap-1 font-mono text-xs text-accent"
      >
        <Icon name="links" className="size-3.5" />
        <span className="ui-digits">{node.parents.length}</span>
      </span>
      <div className="relative min-w-0 flex-1">
        <input
          type="text"
          value={text}
          disabled={disabled}
          aria-label={`ノード ${node.id} の回答に続けて指示を入力`}
          placeholder={disabled ? '回答が届くと入力できます' : '次の指示を入力'}
          enterKeyHint="send"
          className={`nodrag h-10 w-full pr-10! text-base ${fieldClass}`}
          onChange={(event) => setFollowUp(node.id, event.target.value)}
          onKeyDown={(event) => {
            // 日本語入力の変換を確定する Enter では送信しない。
            if (event.key !== 'Enter' || event.nativeEvent.isComposing || event.repeat) return
            event.preventDefault()
            submit()
          }}
        />
        {!disabled && (
          <button
            type="button"
            title="次の指示を送信"
            aria-label="次の指示を送信"
            className="nodrag absolute inset-y-0 right-0 grid w-10 place-items-center rounded text-accent hover:bg-button-hover disabled:pointer-events-none disabled:text-ink-muted"
            disabled={!text.trim()}
            onClick={submit}
          >
            <Icon name="enter" className="size-3.5" />
          </button>
        )}
      </div>
      {!disabled && (
        <Tooltip label="マージ">
          <button
            type="button"
            aria-label="マージ"
            className={`nodrag size-9 shrink-0 p-0! ${buttonClass}`}
            onClick={() => {
              startMerge(node.id)
              onSent?.()
            }}
          >
            <Icon name="pickSources" />
          </button>
        </Tooltip>
      )}
      {!disabled && !node.shipStep && <DocumentButton node={node} />}
      {!disabled && <ShipButton node={node} />}
    </div>
  )
}

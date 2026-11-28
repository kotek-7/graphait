import type { GraphNode } from '../domain/node'
import { useGraphStore } from '../persistence'
import { DocumentButton } from './DocumentControls'
import { Icon } from './Icon'
import { buttonClass, fieldClass } from './styles'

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

  return (
    <div className="flex items-center gap-2">
      <span
        role="img"
        aria-label={`参照する回答は${node.parents.length}件`}
        className="inline-flex items-center gap-1 font-mono text-xs text-[#c1abcd]"
      >
        <Icon name="links" className="size-3.5" />
        {node.parents.length}
      </span>
      <input
        type="text"
        value={text}
        disabled={disabled}
        aria-label={`ノード ${node.id} の回答に続けて指示を入力`}
        placeholder={disabled ? '回答が届くと入力できます' : '次の指示を入力　↵'}
        enterKeyHint="send"
        className={`nodrag min-w-0 flex-1 text-sm ${fieldClass}`}
        onChange={(event) => setFollowUp(node.id, event.target.value)}
        onKeyDown={(event) => {
          // 日本語入力の変換を確定する Enter では送信しない。
          if (event.key !== 'Enter' || event.nativeEvent.isComposing || event.repeat) return
          event.preventDefault()
          const instruction = text.trim()
          if (!instruction) return
          setFollowUp(node.id, '')
          send([node.id], instruction)
          onSent?.()
        }}
      />
      {!disabled && (
        <button
          type="button"
          title="ほかの回答を選んで引き継ぐ"
          aria-label="ほかの回答を選んで引き継ぐ"
          className={`nodrag size-9 shrink-0 p-0 ${buttonClass}`}
          onClick={() => {
            startMerge(node.id)
            onSent?.()
          }}
        >
          <Icon name="pickSources" />
        </button>
      )}
      {!disabled && <DocumentButton node={node} />}
    </div>
  )
}

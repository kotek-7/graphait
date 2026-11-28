import type { GraphNode } from '../domain/node'
import { useGraphStore } from '../store/graphStore'
import { Icon } from './Icon'

// 回答の下に次の指示を書き、Enter で子ノードを足して回答を生成する。回答が届くまでは入力できない。
// 選択ボタンは、ほかの回答も参照元に選んで子を作る（合流）。入力中の指示は合流の確定まで残る。
export function FollowUp({ node }: { node: GraphNode }): React.JSX.Element {
  const text = useGraphStore((state) => state.followUps[node.id] ?? '')
  const setFollowUp = useGraphStore((state) => state.setFollowUp)
  const send = useGraphStore((state) => state.send)
  const startMerge = useGraphStore((state) => state.startMerge)
  const disabled = !node.output

  return (
    <div className="flex items-center gap-2">
      <input
        type="text"
        value={text}
        disabled={disabled}
        aria-label={`ノード ${node.id} の回答に続けて指示を入力`}
        placeholder={disabled ? '回答が届くと入力できます' : '次の指示を入力　↵'}
        enterKeyHint="send"
        className="nodrag min-w-0 flex-1 rounded border border-zinc-300 bg-zinc-50 px-2.5 py-2 text-sm outline-none placeholder:text-zinc-400 focus-visible:border-amber-500 disabled:opacity-55 dark:border-zinc-600 dark:bg-zinc-800"
        onChange={(event) => setFollowUp(node.id, event.target.value)}
        onKeyDown={(event) => {
          // 日本語入力の変換を確定する Enter では送信しない。
          if (event.key !== 'Enter' || event.nativeEvent.isComposing || event.repeat) return
          event.preventDefault()
          const instruction = text.trim()
          if (!instruction) return
          setFollowUp(node.id, '')
          send([node.id], instruction)
        }}
      />
      {!disabled && (
        <button
          type="button"
          title="ほかの回答を選んで引き継ぐ"
          aria-label="ほかの回答を選んで引き継ぐ"
          className="nodrag grid size-9 shrink-0 place-items-center rounded border border-zinc-300 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:border-zinc-600 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          onClick={() => startMerge(node.id)}
        >
          <Icon name="pickSources" />
        </button>
      )}
    </div>
  )
}

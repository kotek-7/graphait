import type { GraphNode } from '../domain/node'
import { useGraphStore } from '../store/graphStore'
import { Icon } from './Icon'
import { fieldClass } from './styles'

// 回答のない下書きの指示を書き、送って回答を生成する。失敗したあとも、直して送り直せる。
// 待機中も同じ形のまま入力だけを止め、カードの高さを変えない。
export function DraftEditor({ node, busy }: { node: GraphNode; busy: boolean }): React.JSX.Element {
  const text = useGraphStore((state) => state.draftTexts[node.id] ?? node.instruction)
  const setDraftText = useGraphStore((state) => state.setDraftText)
  const submitDraft = useGraphStore((state) => state.submitDraft)

  return (
    <div className="flex flex-col gap-2">
      <textarea
        value={text}
        rows={3}
        disabled={busy}
        aria-label={`ノード ${node.id} への質問や指示`}
        placeholder="質問や指示を入力"
        className={`nodrag w-full resize-y leading-relaxed ${fieldClass} bg-[#222428]`}
        onChange={(event) => setDraftText(node.id, event.target.value)}
        onKeyDown={(event) => {
          // Enter で送信し、Shift＋Enter で改行する。日本語入力の変換を確定する Enter では送信しない。
          if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
          if (event.repeat) return
          event.preventDefault()
          submitDraft(node.id)
        }}
      />
      <button
        type="button"
        title={busy ? '回答を作成中' : '指示を送信'}
        aria-label={busy ? '回答を作成中' : '指示を送信'}
        disabled={busy || !text.trim()}
        className="nodrag ml-auto grid h-9 w-14 place-items-center rounded bg-accent font-semibold text-[#211a14] hover:bg-accent-hover disabled:opacity-45 disabled:hover:bg-accent"
        onClick={() => submitDraft(node.id)}
      >
        <Icon
          name={busy ? 'wait' : 'send'}
          className={busy ? 'animate-spin motion-reduce:animate-none' : ''}
        />
      </button>
    </div>
  )
}

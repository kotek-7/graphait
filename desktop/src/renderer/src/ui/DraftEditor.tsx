import type { GraphNode } from '../domain/node'
import { useGraphStore } from '../store/graphStore'
import { Icon } from './Icon'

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
        className="nodrag w-full resize-y rounded border border-zinc-300 bg-zinc-50 p-2.5 text-sm leading-relaxed outline-none placeholder:text-zinc-400 focus-visible:border-amber-500 disabled:opacity-70 dark:border-zinc-600 dark:bg-zinc-800"
        onChange={(event) => setDraftText(node.id, event.target.value)}
      />
      <button
        type="button"
        title={busy ? '回答を作成中' : '指示を送信'}
        aria-label={busy ? '回答を作成中' : '指示を送信'}
        disabled={busy || !text.trim()}
        className="nodrag ml-auto grid h-9 w-14 place-items-center rounded bg-amber-500 text-zinc-900 hover:bg-amber-400 disabled:opacity-40 disabled:hover:bg-amber-500"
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

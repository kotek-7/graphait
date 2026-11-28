import { Panel } from '@xyflow/react'
import { useGraphStore } from '../store/graphStore'
import { Icon } from './Icon'

// 参照元を選んでいる間だけ出る。選んだ件数と、確定・取り消しのボタン。
export function MergeBar(): React.JSX.Element | null {
  const count = useGraphStore((state) => state.merge?.sources.length)
  const confirmMerge = useGraphStore((state) => state.confirmMerge)
  const cancelMerge = useGraphStore((state) => state.cancelMerge)
  if (count === undefined) return null

  return (
    <Panel position="bottom-center">
      <div
        role="toolbar"
        aria-label="参照元の選択"
        className="flex items-center gap-3 rounded-full border border-field-line bg-chrome px-4 py-2 shadow-[0_4px_12px_#0006]"
      >
        <span className="flex items-center gap-1.5 text-[#c1abcd] tabular-nums">
          <Icon name="links" />
          {count}
        </span>
        <button
          type="button"
          title="選んだ回答を引き継ぐ"
          aria-label="選んだ回答を引き継ぐ"
          autoFocus
          className="grid size-8 place-items-center rounded-full bg-accent text-[#211a14] hover:bg-accent-hover"
          onClick={confirmMerge}
        >
          <Icon name="check" />
        </button>
        <button
          type="button"
          title="選択を取り消す"
          aria-label="選択を取り消す"
          className="grid size-8 place-items-center rounded-full text-ink-muted hover:bg-white/10 hover:text-ink"
          onClick={cancelMerge}
        >
          <Icon name="cancel" />
        </button>
      </div>
    </Panel>
  )
}

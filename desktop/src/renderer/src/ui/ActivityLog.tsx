import { useGraphStore } from '../persistence'
import type { NodeId } from '../domain/node'

export function ActivityLog({
  id,
  document = false,
  compact = false
}: {
  id: NodeId
  document?: boolean
  compact?: boolean
}): React.JSX.Element | null {
  const entries = useGraphStore(
    (state) => (document ? state.documentActivity : state.answerActivity)[id]
  )
  if (!entries?.length) return null
  return (
    <ol
      aria-label="Codex の実行ログ"
      className="nodrag cursor-text space-y-2 border-l border-divider pl-2 font-mono text-xs select-text"
    >
      {(compact ? entries.slice(-3) : entries).map((entry) => (
        <li key={entry.id}>
          <div className="flex gap-1.5">
            <span
              aria-label={{ running: '実行中', done: '完了', failed: '失敗' }[entry.status]}
              className={entry.status === 'failed' ? 'text-error' : 'text-ink-muted'}
            >
              {{ running: '›', done: '✓', failed: '×' }[entry.status]}
            </span>
            <span className={compact ? 'truncate' : 'break-all'}>{entry.label}</span>
          </div>
          {entry.detail && (
            <pre className="pl-3.5 whitespace-pre-wrap break-all text-ink-muted">
              {compact
                ? entry.detail.trimEnd().split('\n').slice(-3).join('\n').slice(-420)
                : entry.detail}
            </pre>
          )}
        </li>
      ))}
    </ol>
  )
}

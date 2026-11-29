import { useEffect, useState } from 'react'
import hljs from 'highlight.js/lib/common'
import 'highlight.js/styles/github.css'
import { useSpace, useGraphStore } from '../persistence'
import type { GraphNode } from '../domain/node'
import { Icon, type IconName } from './Icon'
import { Tooltip } from './Tooltip'
import { buttonClass, fieldClass } from './styles'

export function ShipButton({
  node,
  document = false
}: {
  node: GraphNode
  document?: boolean
}): React.JSX.Element {
  const ship = useGraphStore((s) => s.ship)
  return (
    <Tooltip label="Ship">
      <button
        type="button"
        className={`nodrag size-9 shrink-0 p-0! ${buttonClass}`}
        aria-label="Ship"
        onClick={() => ship(node.id, document)}
      >
        <Icon name="ship" />
      </button>
    </Tooltip>
  )
}

function ArtifactAction({
  label,
  icon,
  onClick
}: {
  label: string
  icon: IconName
  onClick: () => void
}): React.JSX.Element {
  return (
    <Tooltip label={label}>
      <button
        type="button"
        aria-label={label}
        className={`nodrag size-8 shrink-0 p-0! ${buttonClass}`}
        onClick={onClick}
      >
        <Icon name={icon} />
      </button>
    </Tooltip>
  )
}

export function ShipContent({
  node,
  expanded = false
}: {
  node: GraphNode
  expanded?: boolean
}): React.JSX.Element {
  const { id, store } = useSpace()
  const snapshot = node.snapshot!
  const [path, setPath] = useState(snapshot.kind === 'code' ? snapshot.entry : snapshot.source)
  const [source, setSource] = useState(false)
  const [loaded, setLoaded] = useState<{
    path: string
    source: boolean
    value: string
    error?: boolean
  }>()
  const [openError, setOpenError] = useState('')
  const [changed, setChanged] = useState(false)
  useEffect(() => {
    if (!expanded) return
    let active = true
    const refresh = (): void => {
      void window.api.checkoutChanged(id, node.id).then(
        (value) => {
          if (active) setChanged(value)
        },
        (e: Error) => {
          if (active) setOpenError(e.message)
        }
      )
    }
    refresh()
    window.addEventListener('focus', refresh)
    return () => {
      active = false
      window.removeEventListener('focus', refresh)
    }
  }, [expanded, id, node.id])
  const showCode = source || snapshot.kind === 'code'
  const requested = showCode ? path : snapshot.kind === 'image' ? snapshot.entry : null
  useEffect(() => {
    let active = true
    if (requested)
      window.api.readSnapshot(id, node.id, requested, !showCode).then(
        (value) => {
          if (active) setLoaded({ path: requested, source: showCode, value })
        },
        (e: Error) => {
          if (active)
            setLoaded({ path: requested, source: showCode, value: e.message, error: true })
        }
      )
    return () => {
      active = false
    }
  }, [id, node.id, requested, showCode])
  const file = loaded?.path === requested && loaded.source === showCode ? loaded : undefined
  const text = expanded ? file?.value : file?.value.split('\n', 11).slice(0, 10).join('\n')
  const language = path.split('.').at(-1) ?? ''
  const highlighted =
    showCode && text && !file?.error && text.length < 160000 && hljs.getLanguage(language)
      ? hljs.highlight(text, { language }).value
      : undefined
  return (
    <section aria-label="実装のプレビュー" className="min-w-0">
      {expanded && (
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <ArtifactAction
            label="フォルダを開く"
            icon="folder"
            onClick={() =>
              void window.api
                .checkoutSnapshot(id, node.id)
                .catch((e: Error) => setOpenError(e.message))
            }
          />
          <ArtifactAction
            label="開始フォルダに書き出す"
            icon="copy"
            onClick={() =>
              void window.api
                .exportSnapshot(id, node.id)
                .catch((e: Error) => setOpenError(e.message))
            }
          />
          {changed && (
            <button
              className={buttonClass}
              onClick={() => {
                const state = store.getState()
                const target = state.branch([node.id], 'ローカルの変更を取り込む', undefined, {
                  shipStep: 'local'
                })
                state.enlarge(null)
                void state.runShipStep(target)
              }}
            >
              変更を取り込む
            </button>
          )}
          {snapshot.kind !== 'code' && (
            <ArtifactAction
              label={source ? 'プレビュー' : 'コード'}
              icon={source ? 'preview' : 'code'}
              onClick={() => setSource(!source)}
            />
          )}
          {showCode && (
            <select
              aria-label="ファイル"
              className={`min-w-0 max-w-full ${fieldClass}`}
              value={path}
              onChange={(e) => setPath(e.target.value)}
            >
              {snapshot.files.map((f) => (
                <option key={f}>{f}</option>
              ))}
            </select>
          )}
          {!showCode && (snapshot.kind === 'ui' || snapshot.kind === 'video') && (
            <ArtifactAction
              label={snapshot.kind === 'ui' ? '画面を開く' : '再生'}
              icon={snapshot.kind === 'ui' ? 'openWindow' : 'play'}
              onClick={() =>
                void window.api
                  .openSnapshot(id, node.id)
                  .catch((e: Error) => setOpenError(e.message))
              }
            />
          )}
        </div>
      )}
      {!expanded && (
        <div className="truncate font-mono text-xs text-ink-muted">
          {showCode ? path : snapshot.entry}
        </div>
      )}
      {file?.error ? (
        <p role="alert">{file.value}</p>
      ) : showCode ? (
        <pre
          className={`rounded bg-field p-2 text-sm ${expanded ? 'overflow-auto' : 'pointer-events-none max-h-52 overflow-hidden'}`}
        >
          {highlighted ? (
            <code dangerouslySetInnerHTML={{ __html: highlighted }} />
          ) : (
            <code>{text}</code>
          )}
        </pre>
      ) : snapshot.kind === 'image' && file ? (
        <img
          alt={snapshot.entry}
          className="mx-auto max-h-full max-w-full object-contain"
          style={{ maxHeight: expanded ? '65vh' : 220 }}
          src={
            'data:image/' +
            (snapshot.entry.toLowerCase().endsWith('.svg')
              ? 'svg+xml'
              : snapshot.entry.split('.').at(-1)) +
            ';base64,' +
            file.value
          }
        />
      ) : snapshot.poster ? (
        <img
          alt={snapshot.entry}
          className="mx-auto max-w-full object-contain"
          style={{ maxHeight: expanded ? '65vh' : 220 }}
          src={'data:image/jpeg;base64,' + snapshot.poster}
        />
      ) : null}
      {openError && <p role="alert">{openError}</p>}
    </section>
  )
}

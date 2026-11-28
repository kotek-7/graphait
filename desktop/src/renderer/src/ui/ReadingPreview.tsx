import { useEffect, useRef, useState } from 'react'

// 長い文章を一定の高さで切り、続きがあるときだけ「…」から全文を開けるようにする。
// ノード内でスクロールさせないので、グラフ上の読み進めと衝突しない。
export function ReadingPreview({
  maxHeight,
  label,
  onExpand,
  children
}: {
  maxHeight: number | '100%'
  label: string
  onExpand: () => void
  children: React.ReactNode
}): React.JSX.Element {
  const frame = useRef<HTMLDivElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const [clipped, setClipped] = useState(false)

  useEffect(() => {
    const outer = frame.current
    const inner = content.current
    if (!outer || !inner) return
    const check = (): void => setClipped(inner.scrollHeight > outer.clientHeight + 1)
    check()
    const observer = new ResizeObserver(check)
    observer.observe(inner)
    observer.observe(outer)
    return () => observer.disconnect()
  }, [])

  return (
    <div className={maxHeight === '100%' ? 'relative min-h-0 flex-1' : 'relative'}>
      <div ref={frame} className="overflow-hidden" style={{ maxHeight }}>
        <div ref={content}>{children}</div>
      </div>
      {clipped && (
        <>
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-card to-transparent" />
          <button
            type="button"
            title={label}
            aria-label={label}
            aria-haspopup="dialog"
            className="nodrag absolute right-0 bottom-0 grid h-6 w-9 place-items-center rounded text-lg leading-none text-ink-muted hover:bg-button-hover hover:text-ink"
            onClick={onExpand}
          >
            …
          </button>
        </>
      )}
    </div>
  )
}

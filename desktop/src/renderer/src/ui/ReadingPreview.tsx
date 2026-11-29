import { useEffect, useRef, useState } from 'react'

// 長い文章を一定の高さに収め、カードにポインターを乗せたまま、スクロールして読めるようにする。
// 続きがあるときは、下端をうっすら隠し、「…」から全文を拡大して開ける。
// スクロールできるときの、ホイールの扱いは GraphCanvas が決める（cardOwnsWheel）。
// 枠の nowheel は React Flow の印で、ここでは React Flow がホイールを奪わず、標準のスクロールにまかせる。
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
  const [atEnd, setAtEnd] = useState(true)

  useEffect(() => {
    const outer = frame.current
    const inner = content.current
    if (!outer || !inner) return
    const check = (): void => {
      setClipped(inner.scrollHeight > outer.clientHeight + 1)
      setAtEnd(outer.scrollTop + outer.clientHeight >= outer.scrollHeight - 1)
    }
    check()
    outer.addEventListener('scroll', check, { passive: true })
    const observer = new ResizeObserver(check)
    observer.observe(inner)
    observer.observe(outer)
    return () => {
      observer.disconnect()
      outer.removeEventListener('scroll', check)
    }
  }, [])

  return (
    <div className={maxHeight === '100%' ? 'relative min-h-0 flex-1' : 'relative'}>
      <div
        ref={frame}
        data-card-scroll
        className="nowheel overflow-x-hidden overflow-y-auto overscroll-contain [scrollbar-width:thin]"
        style={{ maxHeight }}
      >
        <div ref={content}>{children}</div>
      </div>
      {clipped && (
        <>
          {!atEnd && (
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-card to-transparent" />
          )}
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

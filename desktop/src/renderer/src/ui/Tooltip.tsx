import { cloneElement, useState } from 'react'
import { createPortal } from 'react-dom'
import { tooltipPosition } from './tooltipPosition'

type Target = React.ReactElement<React.HTMLAttributes<HTMLElement>>

// アイコンだけのボタンに、ポインターを乗せたとき（キーボードで届いたときも）説明の文字を出す。
// 説明は、グラフの拡大・縮小に左右されないよう、画面と同じ縮尺で、グラフの外に描く。
export function Tooltip({
  label,
  placement = 'top',
  children
}: {
  label: string
  placement?: 'top' | 'bottom'
  children: Target
}): React.JSX.Element {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const original = children.props

  function place(tip: HTMLSpanElement | null): void {
    if (!tip || !anchor) return
    const a = anchor.getBoundingClientRect()
    const t = tip.getBoundingClientRect()
    const { left, top } = tooltipPosition(
      { left: a.left, top: a.top, width: a.width, height: a.height },
      { width: t.width, height: t.height },
      { width: window.innerWidth, height: window.innerHeight },
      placement
    )
    tip.style.left = `${left}px`
    tip.style.top = `${top}px`
    tip.style.visibility = 'visible'
  }

  return (
    <>
      {cloneElement(children, {
        onPointerEnter: (event) => {
          original.onPointerEnter?.(event)
          setAnchor(event.currentTarget)
        },
        onPointerLeave: (event) => {
          original.onPointerLeave?.(event)
          setAnchor(null)
        },
        onFocus: (event) => {
          original.onFocus?.(event)
          if (event.currentTarget.matches(':focus-visible')) setAnchor(event.currentTarget)
        },
        onBlur: (event) => {
          original.onBlur?.(event)
          setAnchor(null)
        },
        onClick: (event) => {
          original.onClick?.(event)
          setAnchor(null)
        }
      })}
      {anchor &&
        createPortal(
          <span
            ref={place}
            role="tooltip"
            style={{ visibility: 'hidden', left: 0, top: 0 }}
            className="pointer-events-none fixed z-50 rounded-md bg-ink px-2 py-1 text-xs whitespace-nowrap text-card shadow-md"
          >
            {label}
          </span>,
          // モーダルの中のボタンなら、モーダルの中に描く（そうしないと、モーダルの裏に隠れる）。
          anchor.closest('dialog') ?? document.body
        )}
    </>
  )
}

interface Box {
  left: number
  top: number
  width: number
  height: number
}

// 画面の外へはみ出さないように、説明の位置を決める。指定の側に収まらないときは、反対側に出す。
export function tooltipPosition(
  anchor: Box,
  tip: { width: number; height: number },
  viewport: { width: number; height: number },
  placement: 'top' | 'bottom',
  gap = 8,
  margin = 8
): { left: number; top: number } {
  const centered = anchor.left + anchor.width / 2 - tip.width / 2
  const left = Math.max(margin, Math.min(centered, viewport.width - margin - tip.width))
  const above = anchor.top - gap - tip.height
  const below = anchor.top + anchor.height + gap
  const fitsAbove = above >= margin
  const fitsBelow = below + tip.height <= viewport.height - margin
  const top = placement === 'top' ? (fitsAbove ? above : below) : fitsBelow ? below : above
  return { left, top }
}

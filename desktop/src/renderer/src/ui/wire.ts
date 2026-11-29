// 画面上の点の下にある、グラフのカード。
// - カードがなければ null（空白）
// - 回答や下書きのカードなら、そのノードの番号
// - 設計文書のカードなど、線を落とせないカードなら 'ignore'
export function nodeAt(x: number, y: number): number | null | 'ignore' {
  const element = document.elementFromPoint(x, y)?.closest<HTMLElement>('.react-flow__node')
  if (!element) return null
  return element.classList.contains('react-flow__node-chat') ? Number(element.dataset.id) : 'ignore'
}

// マウスとタッチの、どちらのイベントからも、画面上の位置を取り出す。
export function pointOf(event: MouseEvent | TouchEvent): { x: number; y: number } {
  const point = 'changedTouches' in event ? event.changedTouches[0] : event
  return { x: point.clientX, y: point.clientY }
}

export interface ScrollBox {
  scrollHeight: number
  clientHeight: number
}

// 本文が枠に収まらず、スクロールできるか。
export function isScrollable({ scrollHeight, clientHeight }: ScrollBox): boolean {
  return scrollHeight > clientHeight + 1
}

export interface WheelDelta {
  deltaX: number
  deltaY: number
  ctrlKey: boolean
  shiftKey: boolean
}

// ホイールの入力を、グラフ（視点の移動・ズーム）ではなく、カードの本文のスクロールに使うか。
// - 本文がスクロールできるときだけ（収まっているなら、グラフを動かす）
// - 上下の動きが主なときだけ（横の動きは、グラフを動かす）
// - Ctrl や Shift を押しているときは、グラフの操作（ピンチによるズームなど）を優先する
// 端まで来たあとも、ポインターが本文の上にある間は、本文に使い続ける。勢いのついたスクロールが、
// 端でそのままグラフの移動に変わってしまうのを防ぐため。
export function cardOwnsWheel(
  box: ScrollBox,
  { deltaX, deltaY, ctrlKey, shiftKey }: WheelDelta
): boolean {
  if (ctrlKey || shiftKey) return false
  if (!isScrollable(box)) return false
  return deltaY !== 0 && Math.abs(deltaY) >= Math.abs(deltaX)
}

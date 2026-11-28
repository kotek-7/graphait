export interface Box {
  x: number
  y: number
  width: number
  height: number
}

export interface ViewportState {
  x: number
  y: number
  zoom: number
}

// 一方向の移動量。端から余白を空けて収める。収まらない大きさなら、先頭を余白に合わせる。
function shift(start: number, size: number, available: number, margin: number): number {
  const end = available - margin
  if (start < margin || size > end - margin) return margin - start
  return Math.min(0, end - start - size)
}

// 倍率を保ち、ノードが見える分だけ視点を動かす。box はグラフ座標。
export function revealViewport(
  viewport: ViewportState,
  box: Box,
  available: { width: number; height: number },
  margin = 16
): ViewportState {
  const { x, y, zoom } = viewport
  return {
    zoom,
    x: x + shift(x + box.x * zoom, box.width * zoom, available.width, margin),
    y: y + shift(y + box.y * zoom, box.height * zoom, available.height, margin)
  }
}

export const MIN_ZOOM = 0.2
export const MAX_ZOOM = 2

// 点（画面上の位置）を動かさずに、倍率を factor 倍にする。倍率は範囲内に収める。
export function zoomAt(
  viewport: ViewportState,
  factor: number,
  point: { x: number; y: number }
): ViewportState {
  const zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, viewport.zoom * factor))
  return {
    zoom,
    x: point.x - ((point.x - viewport.x) * zoom) / viewport.zoom,
    y: point.y - ((point.y - viewport.y) * zoom) / viewport.zoom
  }
}

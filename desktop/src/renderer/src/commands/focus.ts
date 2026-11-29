import type { NodeId } from '../domain/node'

// ノードの入力欄（回答済みなら続きの指示、下書きなら指示）にフォーカスを移す。移せたら true。
export function focusNodeInput(id: NodeId): boolean {
  const node = `.react-flow__node[data-id="${id}"]`
  const field = document.querySelector<HTMLElement>(
    `${node} textarea:not(:disabled), ${node} input[type="text"]:not(:disabled)`
  )
  if (!field) return false
  field.focus({ preventScroll: true })
  return true
}

// 新しく足したノードは、描画されるまで入力欄がない。描画されるのを数フレーム待って、フォーカスを移す。
export function focusAfterRender(id: NodeId, frames = 12): void {
  if (focusNodeInput(id) || frames <= 0) return
  requestAnimationFrame(() => focusAfterRender(id, frames - 1))
}

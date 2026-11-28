import type { StoreApi } from 'zustand'
import type { GraphState } from '../store/graphStore'
import { diffNodes } from './diff'
import type { WriteQueue } from './writeQueue'

// ストアの nodes が変わるたびに、前後の差を書き込みキューへ積む。
// 画面は保存を待たない。戻り値で購読を解除できる。
export function attachPersistence(
  store: Pick<StoreApi<GraphState>, 'subscribe'>,
  queue: WriteQueue
): () => void {
  return store.subscribe((state, previous) => {
    if (state.nodes === previous.nodes) return
    for (const change of diffNodes(previous.nodes, state.nodes)) queue.enqueue(change)
  })
}

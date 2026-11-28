import type { GraphNode, NodeId } from '../domain/node'
import type { Change } from './repository'

const sameParents = (a: NodeId[], b: NodeId[]): boolean =>
  a.length === b.length && a.every((id, i) => id === b[i])

// 回答・再開地点・設計文書は main で保存済み。編集可能な項目だけをキューへ送る。
function sameContent(a: GraphNode, b: GraphNode): boolean {
  return (
    a.instruction === b.instruction &&
    a.width === b.width &&
    a.documentPosition?.x === b.documentPosition?.x &&
    a.documentPosition?.y === b.documentPosition?.y &&
    sameParents(a.parents, b.parents)
  )
}

// ストアの nodes の前後から、保存先へ伝える変更を作る。
// 実測の高さや選択のように、nodes の外にある状態は保存しない。
export function diffNodes(prev: GraphNode[], next: GraphNode[]): Change[] {
  const before = new Map(prev.map((node) => [node.id, node]))
  const upserts: Change[] = []
  const moved: { id: NodeId; x: number; y: number }[] = []
  const kept = new Set<NodeId>()

  for (const node of next) {
    kept.add(node.id)
    const old = before.get(node.id)
    if (old === node) continue
    if (!old || !sameContent(old, node)) {
      upserts.push({ type: 'upsert-node', node })
    } else if (old.x !== node.x || old.y !== node.y) {
      moved.push({ id: node.id, x: node.x, y: node.y })
    }
  }

  const removed = prev.filter((node) => !kept.has(node.id)).map((node) => node.id)
  return [
    ...upserts,
    ...(moved.length ? [{ type: 'move-nodes', positions: moved } as const] : []),
    ...(removed.length ? [{ type: 'remove-nodes', ids: removed } as const] : [])
  ]
}

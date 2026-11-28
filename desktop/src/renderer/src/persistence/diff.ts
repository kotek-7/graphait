import type { GraphNode, NodeId } from '../domain/node'
import type { Change } from './repository'

const sameParents = (a: NodeId[], b: NodeId[]): boolean =>
  a.length === b.length && a.every((id, i) => id === b[i])

// 座標以外の中身が同じか。artifact は変わるときに作り直されるので、参照で比べる。
function sameContent(a: GraphNode, b: GraphNode): boolean {
  return (
    a.instruction === b.instruction &&
    a.output === b.output &&
    a.width === b.width &&
    a.artifact === b.artifact &&
    a.codex?.threadId === b.codex?.threadId &&
    a.codex?.turnId === b.codex?.turnId &&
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

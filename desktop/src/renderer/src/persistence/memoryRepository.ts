import type { GraphNode } from '../domain/node'
import type { GraphRepository } from './repository'

export interface MemoryRepository extends GraphRepository {
  snapshot: () => GraphNode[]
}

// メモリ上だけの保存先。SQLite の実装ができるまでの代わりと、テストの確認先に使う。
export function createMemoryRepository(initial: GraphNode[] = []): MemoryRepository {
  const nodes = new Map(initial.map((node) => [node.id, node]))

  return {
    load: async () => (nodes.size ? [...nodes.values()] : null),

    apply: async (changes) => {
      for (const change of changes) {
        if (change.type === 'upsert-node') {
          nodes.set(change.node.id, change.node)
        } else if (change.type === 'move-nodes') {
          for (const { id, x, y } of change.positions) {
            const node = nodes.get(id)
            if (node) nodes.set(id, { ...node, x, y })
          }
        } else {
          for (const id of change.ids) nodes.delete(id)
        }
      }
    },

    snapshot: () => [...nodes.values()]
  }
}

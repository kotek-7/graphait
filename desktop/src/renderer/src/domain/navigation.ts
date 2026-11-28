import type { GraphNode, NodeId } from './node'

export type Direction = 'up' | 'down' | 'left' | 'right'

// 根からの段。親の最も深い段の次。循環があっても止まるよう、訪問中は 0 として扱う。
function depths(nodes: GraphNode[]): Map<NodeId, number> {
  const byId = new Map(nodes.map((node) => [node.id, node]))
  const result = new Map<NodeId, number>()
  const visiting = new Set<NodeId>()
  const depthOf = (node: GraphNode): number => {
    const known = result.get(node.id)
    if (known !== undefined) return known
    if (visiting.has(node.id)) return 0
    visiting.add(node.id)
    let depth = 0
    for (const id of node.parents) {
      const parent = byId.get(id)
      if (parent) depth = Math.max(depth, depthOf(parent) + 1)
    }
    visiting.delete(node.id)
    result.set(node.id, depth)
    return depth
  }
  for (const node of nodes) depthOf(node)
  return result
}

const byPosition = (a: GraphNode, b: GraphNode): number => a.x - b.x || a.y - b.y || a.id - b.id

// 選択を、グラフの上で隣のノードへ移す。移れないときは null。
// - 上: 参照元（先頭の親）
// - 下: 参照している側（子）のうち、最も左
// - 左右: 同じ段で、隣のノード
// 何も選んでいないときは、どの向きでも、最も上で最も左のノードを選ぶ。
export function moveSelection(
  nodes: GraphNode[],
  current: NodeId | null,
  direction: Direction
): NodeId | null {
  if (!nodes.length) return null
  const from = nodes.find((node) => node.id === current)
  if (!from) {
    return [...nodes].sort((a, b) => a.y - b.y || a.x - b.x || a.id - b.id)[0].id
  }

  if (direction === 'up') {
    return from.parents.find((id) => nodes.some((node) => node.id === id)) ?? null
  }
  if (direction === 'down') {
    return nodes.filter((node) => node.parents.includes(from.id)).sort(byPosition)[0]?.id ?? null
  }

  const level = depths(nodes)
  const row = nodes.filter((node) => level.get(node.id) === level.get(from.id)).sort(byPosition)
  const index = row.findIndex((node) => node.id === from.id)
  return row[direction === 'left' ? index - 1 : index + 1]?.id ?? null
}

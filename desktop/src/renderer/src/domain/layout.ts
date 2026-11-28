import type { GraphNode, NodeId } from './node'

export interface Position {
  x: number
  y: number
}

// ノードの標準の幅と、段・列の間隔（旧版の nodeWidth・columnGap・分岐時の 80 に対応）。
export const CARD_WIDTH = 480
export const COLUMN_GAP = 44
export const ROW_GAP = 80

export interface LayoutOptions {
  width: number
  gapX: number
  gapY: number
  heightOf: (id: NodeId) => number
}

// 親が上、子が下、並行する枝が横。同じ段の中は現在の y の順を保ち、段ごとに中央へ寄せる。
export function layoutByDepth(
  nodes: GraphNode[],
  { width, gapX, gapY, heightOf }: LayoutOptions
): Map<NodeId, Position> {
  const byId = new Map(nodes.map((node) => [node.id, node]))
  const depths = new Map<NodeId, number>()
  const visiting = new Set<NodeId>()

  function depthOf(node: GraphNode): number {
    const known = depths.get(node.id)
    if (known !== undefined) return known
    if (visiting.has(node.id)) throw new Error('接続が循環しています。')
    visiting.add(node.id)
    let depth = 0
    for (const id of node.parents) {
      const parent = byId.get(id)
      if (!parent) throw new Error('参照先のノードが見つかりません。')
      depth = Math.max(depth, depthOf(parent) + 1)
    }
    visiting.delete(node.id)
    depths.set(node.id, depth)
    return depth
  }

  const rows: GraphNode[][] = []
  for (const node of nodes) (rows[depthOf(node)] ??= []).push(node)

  const positions = new Map<NodeId, Position>()
  let y = 0
  for (const row of rows) {
    row.sort((a, b) => a.y - b.y)
    row.forEach((node, i) => {
      positions.set(node.id, { x: (i - (row.length - 1) / 2) * (width + gapX), y })
    })
    y += Math.max(...row.map((node) => heightOf(node.id))) + gapY
  }
  return positions
}

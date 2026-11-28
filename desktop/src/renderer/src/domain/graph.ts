import type { Position } from './layout'
import type { GraphNode, NodeId } from './node'

export interface PlacementOptions {
  width: number
  gapX: number
  gapY: number
  heightOf: (id: NodeId) => number
}

// 同じ高さに並ぶノードとの余白と、新しいノードの下に空ける探索範囲（旧版の 24 と 250）。
const ROW_MARGIN = 24
const ROW_LOOKAHEAD = 250

// 親の真下を基準に置き、同じ高さのノードと重なるときは右へずらす。
export function branchPosition(
  nodes: GraphNode[],
  parents: GraphNode[],
  { width, gapX, gapY, heightOf }: PlacementOptions
): Position {
  const widthOf = (node: GraphNode): number => node.width ?? width
  const bottom = (node: GraphNode): number => node.y + heightOf(node.id)
  const y = Math.max(...parents.map(bottom)) + gapY
  let x =
    parents.reduce((sum, node) => sum + node.x + widthOf(node) / 2, 0) / parents.length - width / 2
  const row = nodes
    .filter((other) => bottom(other) + ROW_MARGIN > y && other.y < y + ROW_LOOKAHEAD)
    .sort((a, b) => a.x - b.x)
  for (const other of row) {
    if (x + width + ROW_MARGIN > other.x && x < other.x + widthOf(other) + ROW_MARGIN) {
      x = other.x + widthOf(other) + gapX
    }
  }
  return { x, y }
}

// 参照元の回答を親にして、新しい下書きのノードを足す。親は回答済みでなければならない。
// 既存のノードは書き換えない。
export function appendBranch(
  nodes: GraphNode[],
  parentIds: NodeId[],
  instruction: string,
  options: PlacementOptions
): { nodes: GraphNode[]; created: GraphNode } {
  const ids = [...new Set(parentIds)]
  if (!ids.length) throw new Error('参照元の回答を選んでください。')
  const parents = ids.map((id) => {
    const parent = nodes.find((node) => node.id === id)
    if (!parent?.output) throw new Error('参照先の回答が見つかりません。')
    return parent
  })
  const { x, y } = branchPosition(nodes, parents, options)
  const created: GraphNode = {
    id: Math.max(0, ...nodes.map((node) => node.id)) + 1,
    parents: ids,
    instruction,
    output: '',
    x,
    y
  }
  return { nodes: [...nodes, created], created }
}

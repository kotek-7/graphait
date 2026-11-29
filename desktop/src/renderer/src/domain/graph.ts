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
// 置く位置を指定しなければ、親の真下に置く。既存のノードは書き換えない。
export function appendBranch(
  nodes: GraphNode[],
  parentIds: NodeId[],
  instruction: string,
  options: PlacementOptions,
  at?: Position
): { nodes: GraphNode[]; created: GraphNode } {
  const ids = [...new Set(parentIds)]
  if (!ids.length) throw new Error('参照元の回答を選んでください。')
  const parents = ids.map((id) => {
    const parent = nodes.find((node) => node.id === id)
    if (!parent?.output) throw new Error('参照先の回答が見つかりません。')
    return parent
  })
  const { x, y } = at ?? branchPosition(nodes, parents, options)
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

// 回答済みのノードを、回答のない下書きの参照元に加える。下書きにしか加えられない。
// 下書きは、ほかのノードの参照元にならないので、循環はできない。
export function addParent(nodes: GraphNode[], draftId: NodeId, sourceId: NodeId): GraphNode[] {
  const source = nodes.find((node) => node.id === sourceId)
  if (!source?.output) throw new Error('参照先の回答が見つかりません。')
  const draft = nodes.find((node) => node.id === draftId)
  if (!draft || draft.output || draft.shipStep)
    throw new Error('参照元を足せるのは、回答のない下書きだけです。')
  if (draft.parents.includes(sourceId)) throw new Error('すでに接続されています。')
  return nodes.map((node) =>
    node.id === draftId ? { ...node, parents: [...node.parents, sourceId] } : node
  )
}

// 出力ソケットから引いた線を、どこへ落としたかで、何が起きるか。
// - 空白: 新しい下書きを、その位置に出す
// - 別の回答: 二つの回答を参照元にする、新しい下書きを出す（合流）
// - 下書き: その下書きの参照元に加える
// 自分自身、すでに参照している下書き、生成中の下書きには落とせない（null）。
export type WireDrop = { kind: 'new' } | { kind: 'merge' | 'connect'; target: NodeId }

export function wireDrop(
  nodes: GraphNode[],
  sourceId: NodeId,
  targetId: NodeId | null,
  isBusy: (id: NodeId) => boolean
): WireDrop | null {
  if (targetId === null) return { kind: 'new' }
  if (targetId === sourceId) return null
  const target = nodes.find((node) => node.id === targetId)
  if (!target) return null
  if (target.output) return { kind: 'merge', target: target.id }
  if (target.shipStep || isBusy(target.id) || target.parents.includes(sourceId)) return null
  return { kind: 'connect', target: target.id }
}

// 回答のない下書きを削除する。回答済みのノードは、回答とその根拠を固定するので、削除できない。
// 下書きは、ほかのノードの参照元にならない（参照元になれるのは回答済みだけ）ので、参照が残ることはない。
export function removeDraft(nodes: GraphNode[], id: NodeId): GraphNode[] {
  const node = nodes.find((candidate) => candidate.id === id)
  if (!node) throw new Error('ノードが見つかりません。')
  if (node.output) throw new Error('削除できるのは、回答のない下書きだけです。')
  return nodes.filter((candidate) => candidate.id !== id)
}

// 回答のない下書きに入るつなぎ（線）を切る。回答済みのノードの参照元は、回答の根拠なので、切れない。
export function cutWire(nodes: GraphNode[], sourceId: NodeId, targetId: NodeId): GraphNode[] {
  const target = nodes.find((node) => node.id === targetId)
  if (!target) throw new Error('ノードが見つかりません。')
  if (target.shipStep) throw new Error('Ship の参照元は切れません。')
  if (target.output) throw new Error('回答済みのノードの参照元は、切れません。')
  if (!target.parents.includes(sourceId)) throw new Error('つながっていません。')
  return nodes.map((node) =>
    node.id === targetId ? { ...node, parents: node.parents.filter((id) => id !== sourceId) } : node
  )
}

// 回答のない下書きで、生成中でなければ、削除できる。
export function canDeleteDraft(
  nodes: GraphNode[],
  id: NodeId,
  isBusy: (id: NodeId) => boolean
): boolean {
  const node = nodes.find((candidate) => candidate.id === id)
  return Boolean(node && !node.output && !isBusy(id))
}

// つなぎを切れるのは、生成中でない下書きに入る線だけ。
export function canCutWire(
  nodes: GraphNode[],
  sourceId: NodeId,
  targetId: NodeId,
  isBusy: (id: NodeId) => boolean
): boolean {
  const target = nodes.find((node) => node.id === targetId)
  return Boolean(
    target &&
    !target.shipStep &&
    !target.output &&
    !isBusy(targetId) &&
    target.parents.includes(sourceId)
  )
}

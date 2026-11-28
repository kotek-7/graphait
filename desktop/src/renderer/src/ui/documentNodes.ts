import { CARD_WIDTH, COLUMN_GAP, ROW_GAP, type Position } from '../domain/layout'
import type { GraphNode, NodeId } from '../domain/node'
import type { DocumentFlowNode } from './DocumentNodeCard'

// 会話履歴には加えず、元の回答に保存された成果物をグラフ上のノードとして表示する。
export function documentNodes(
  graph: GraphNode[],
  heights: Record<NodeId, number>,
  pending: NodeId[],
  errors: Record<NodeId, string>,
  documentHeights: Record<NodeId, number>,
  drag: (Position & { id: NodeId }) | null
): DocumentFlowNode[] {
  const owners = graph.filter(
    (node) => node.output && (node.artifact || pending.includes(node.id) || errors[node.id])
  )
  const occupied = graph.map((node) => ({
    x: node.x,
    y: node.y,
    width: CARD_WIDTH,
    height: heights[node.id] ?? 0
  }))
  for (const node of owners) {
    if (node.documentPosition)
      occupied.push({
        ...node.documentPosition,
        width: CARD_WIDTH,
        height: documentHeights[node.id] ?? 400
      })
  }
  return owners.map((chat): DocumentFlowNode => {
    const height = documentHeights[chat.id] ?? 400
    const y = chat.y + (heights[chat.id] ?? 0) + ROW_GAP
    let x = chat.x
    if (!chat.documentPosition) {
      for (const box of occupied
        .filter((box) => box.y < y + height && box.y + box.height > y)
        .sort((a, b) => a.x - b.x)) {
        if (x < box.x + box.width + COLUMN_GAP && x + CARD_WIDTH + COLUMN_GAP > box.x)
          x = box.x + box.width + COLUMN_GAP
      }
      occupied.push({ x, y, width: CARD_WIDTH, height })
    }
    return {
      id: `document-${chat.id}`,
      measured:
        documentHeights[chat.id] === undefined
          ? undefined
          : { width: CARD_WIDTH, height: documentHeights[chat.id] },
      type: 'document',
      position: drag?.id === chat.id ? drag : (chat.documentPosition ?? { x, y }),
      selectable: false,
      data: { chat }
    }
  })
}

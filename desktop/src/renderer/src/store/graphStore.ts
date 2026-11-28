import { create, type StoreApi, type UseBoundStore } from 'zustand'
import toolLoan from '../domain/fixtures/tool-loan.json'
import { appendBranch } from '../domain/graph'
import { CARD_WIDTH, COLUMN_GAP, ROW_GAP, type Position } from '../domain/layout'
import type { GraphNode, NodeId } from '../domain/node'

export interface GraphState {
  nodes: GraphNode[]
  // 描画後に実測したカードの高さ。保存しない。
  heights: Record<NodeId, number>
  selection: NodeId[]
  // 新しく足したノードを見える位置へ寄せる要求。測定が済んだら画面側が消す。
  pendingReveal: NodeId | null
  setHeight: (id: NodeId, height: number) => void
  moveNode: (id: NodeId, position: Position) => void
  applyLayout: (positions: Map<NodeId, Position>) => void
  select: (id: NodeId, selected: boolean) => void
  branch: (parentIds: NodeId[], instruction: string) => NodeId
  clearReveal: () => void
}

export function createGraphStore(initial: GraphNode[]): UseBoundStore<StoreApi<GraphState>> {
  return create<GraphState>()((set, get) => ({
    nodes: initial,
    heights: {},
    selection: [],
    pendingReveal: null,

    setHeight: (id, height) => {
      if (get().heights[id] === height) return
      set((state) => ({ heights: { ...state.heights, [id]: height } }))
    },

    moveNode: (id, position) =>
      set((state) => ({
        nodes: state.nodes.map((node) => (node.id === id ? { ...node, ...position } : node))
      })),

    applyLayout: (positions) =>
      set((state) => ({
        nodes: state.nodes.map((node) => ({ ...node, ...positions.get(node.id) }))
      })),

    select: (id, selected) =>
      set((state) => {
        const has = state.selection.includes(id)
        if (selected === has) return state
        return {
          selection: selected ? [...state.selection, id] : state.selection.filter((s) => s !== id)
        }
      }),

    branch: (parentIds, instruction) => {
      const { nodes, heights } = get()
      const { nodes: next, created } = appendBranch(nodes, parentIds, instruction, {
        width: CARD_WIDTH,
        gapX: COLUMN_GAP,
        gapY: ROW_GAP,
        heightOf: (id) => heights[id] ?? 0
      })
      set({ nodes: next, pendingReveal: created.id })
      return created.id
    },

    clearReveal: () => set({ pendingReveal: null })
  }))
}

export const useGraphStore = createGraphStore(toolLoan as GraphNode[])

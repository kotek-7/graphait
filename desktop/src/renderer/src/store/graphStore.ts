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
  // 初期配置が要るか。保存済みのグラフを読み込んだときは不要。
  needsLayout: boolean
  // 入力中の次の指示。ノードごとに持ち、送信か合流の確定で空にする。
  followUps: Record<NodeId, string>
  // 合流の参照元を選んでいる間の状態。origin は選択ボタンを押した回答で、常に先頭に入る。
  merge: { origin: NodeId; sources: NodeId[] } | null
  setFollowUp: (id: NodeId, text: string) => void
  startMerge: (origin: NodeId) => void
  toggleMergeSource: (id: NodeId) => void
  cancelMerge: () => void
  confirmMerge: () => NodeId
  hydrate: (nodes: GraphNode[]) => void
  setHeight: (id: NodeId, height: number) => void
  moveNode: (id: NodeId, position: Position) => void
  applyLayout: (positions: Map<NodeId, Position>) => void
  select: (id: NodeId, selected: boolean) => void
  branch: (parentIds: NodeId[], instruction: string) => NodeId
  clearReveal: () => void
}

// 参照元にできるのは回答済みのノードだけ。
function requireAnswered(nodes: GraphNode[], id: NodeId): void {
  if (!nodes.find((node) => node.id === id)?.output) {
    throw new Error('参照先の回答が見つかりません。')
  }
}

export function createGraphStore(initial: GraphNode[]): UseBoundStore<StoreApi<GraphState>> {
  return create<GraphState>()((set, get) => ({
    nodes: initial,
    heights: {},
    selection: [],
    pendingReveal: null,
    needsLayout: true,
    followUps: {},
    merge: null,

    setFollowUp: (id, text) => set((state) => ({ followUps: { ...state.followUps, [id]: text } })),

    startMerge: (origin) => {
      requireAnswered(get().nodes, origin)
      set({ merge: { origin, sources: [origin] } })
    },

    toggleMergeSource: (id) => {
      const { merge, nodes } = get()
      if (!merge || id === merge.origin) return
      if (merge.sources.includes(id)) {
        set({ merge: { ...merge, sources: merge.sources.filter((source) => source !== id) } })
        return
      }
      requireAnswered(nodes, id)
      set({ merge: { ...merge, sources: [...merge.sources, id] } })
    },

    cancelMerge: () => set({ merge: null }),

    // 選んだ回答を選んだ順に親にして、子を足す。指示が空なら、指示のない下書きになる。
    confirmMerge: () => {
      const { merge, followUps } = get()
      if (!merge) throw new Error('参照元を選んでいません。')
      const created = get().branch(merge.sources, (followUps[merge.origin] ?? '').trim())
      set((state) => ({ merge: null, followUps: { ...state.followUps, [merge.origin]: '' } }))
      return created
    },

    hydrate: (nodes) => set({ nodes, needsLayout: false }),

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
        nodes: state.nodes.map((node) => ({ ...node, ...positions.get(node.id) })),
        needsLayout: false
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

import { create, type StoreApi, type UseBoundStore } from 'zustand'
import { api } from '../api'
import type { GraphaitApi } from '../api/types'
import { conversationPath, generationContext } from '../domain/conversation'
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
  // ポインターが乗っているノード。その参照元と、参照元から来る線を強調する。保存しない。
  traced: NodeId | null
  // 拡大して読んでいるノード。
  enlarged: NodeId | null
  // 入力中の次の指示。ノードごとに持ち、送信か合流の確定で空にする。
  followUps: Record<NodeId, string>
  // 下書きの指示を入力中の文字。送信で確定して空にする。
  draftTexts: Record<NodeId, string>
  // 回答を生成中のノード。保存しない。
  pending: NodeId[]
  // 生成に失敗したノードの、利用者に見せる message。次に生成を始めるときに消す。
  errors: Record<NodeId, string>
  generateDocument: (id: NodeId) => Promise<void>
  flipped: NodeId[]
  flip: (id: NodeId) => void
  // 合流の参照元を選んでいる間の状態。origin は選択ボタンを押した回答で、常に先頭に入る。
  merge: { origin: NodeId; sources: NodeId[] } | null
  trace: (id: NodeId | null) => void
  enlarge: (id: NodeId | null) => void
  setFollowUp: (id: NodeId, text: string) => void
  setDraftText: (id: NodeId, text: string) => void
  // 下書きの回答を生成する。回答済み・生成中のノードには何もしない。
  generate: (id: NodeId) => Promise<void>
  // 参照元を親に子を足し、そのまま回答を生成する。
  send: (parentIds: NodeId[], instruction: string) => NodeId
  // 入力中の指示を下書きに確定して、回答を生成する。空なら何もしない。
  submitDraft: (id: NodeId) => void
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

const without = <T>(record: Record<NodeId, T>, id: NodeId): Record<NodeId, T> => {
  const next = { ...record }
  delete next[id]
  return next
}

const unconfiguredApi: GraphaitApi = {
  generate: async () => {
    throw new Error('生成の窓口が設定されていません。')
  },
  createArtifact: async () => {
    throw new Error('生成の窓口が設定されていません。')
  }
}

export function createGraphStore(
  initial: GraphNode[],
  graphaitApi: GraphaitApi = unconfiguredApi
): UseBoundStore<StoreApi<GraphState>> {
  return create<GraphState>()((set, get) => ({
    nodes: initial,
    heights: {},
    selection: [],
    pendingReveal: null,
    needsLayout: true,
    traced: null,
    enlarged: null,
    followUps: {},
    draftTexts: {},
    pending: [],
    errors: {},
    merge: null,
    flipped: [],
    flip: (id) => {
      const showing = get().flipped.includes(id)
      set((state) => ({
        flipped: showing ? state.flipped.filter((item) => item !== id) : [...state.flipped, id]
      }))
      if (!showing) void get().generateDocument(id)
    },

    generateDocument: async (id) => {
      const { nodes, pending } = get()
      const node = nodes.find((candidate) => candidate.id === id)
      if (!node?.output || node.artifact || pending.includes(id)) return
      set((state) => ({ pending: [...state.pending, id], errors: without(state.errors, id) }))
      try {
        const context = node.codex
          ? []
          : conversationPath(node, (key) => nodes.find((candidate) => candidate.id === key))
        const { output } = await graphaitApi.createArtifact({ parent: node.codex, context })
        set((state) => ({
          nodes: state.nodes.map((candidate) =>
            candidate.id === id && !candidate.artifact
              ? { ...candidate, artifact: { kind: 'design', markdown: output } }
              : candidate
          )
        }))
      } catch (error) {
        set((state) => ({
          errors: {
            ...state.errors,
            [id]: error instanceof Error ? error.message : '設計文書を作成できませんでした。'
          }
        }))
      } finally {
        set((state) => ({ pending: state.pending.filter((key) => key !== id) }))
      }
    },

    trace: (id) => {
      if (get().traced !== id) set({ traced: id })
    },

    enlarge: (id) => {
      if (get().enlarged !== id) set({ enlarged: id })
    },

    setFollowUp: (id, text) => set((state) => ({ followUps: { ...state.followUps, [id]: text } })),

    setDraftText: (id, text) =>
      set((state) => ({ draftTexts: { ...state.draftTexts, [id]: text } })),

    generate: async (id) => {
      const { nodes, pending } = get()
      const node = nodes.find((candidate) => candidate.id === id)
      if (!node || node.output || pending.includes(id)) return
      set((state) => ({ pending: [...state.pending, id], errors: without(state.errors, id) }))
      try {
        const lookup = (key: NodeId): GraphNode | undefined => nodes.find((n) => n.id === key)
        const sources = node.parents.map((key) => {
          const parent = lookup(key)
          if (!parent?.output) throw new Error('参照先の回答が見つかりません。')
          return parent
        })
        const base = sources[0]
        // 最初の親の履歴は Codex が保持する。追加の枝と明示的な言及だけを渡す。
        let context = base?.codex && sources.length === 1 ? [] : generationContext(sources, lookup)
        if (base?.codex && context.length) {
          const inherited = new Set(conversationPath(base, lookup).map((turn) => turn.id))
          context = context.filter((item) => !('id' in item) || !inherited.has(item.id))
        }
        const { output, codex } = await graphaitApi.generate({
          instruction: node.instruction,
          context: context.map((item) => {
            const codex = 'id' in item && lookup(item.id)?.codex
            return codex ? { ...item, codex } : item
          }),
          parent: base?.codex
        })
        set((state) => ({
          nodes: state.nodes.map((candidate) =>
            candidate.id === id ? { ...candidate, output, codex } : candidate
          )
        }))
      } catch (error) {
        const message = error instanceof Error ? error.message : '回答を取得できませんでした。'
        set((state) => ({ errors: { ...state.errors, [id]: message } }))
      } finally {
        set((state) => ({ pending: state.pending.filter((pendingId) => pendingId !== id) }))
      }
    },

    send: (parentIds, instruction) => {
      const id = get().branch(parentIds, instruction)
      void get().generate(id)
      return id
    },

    submitDraft: (id) => {
      const { nodes, draftTexts, pending } = get()
      const node = nodes.find((candidate) => candidate.id === id)
      if (!node || node.output || pending.includes(id)) return
      const instruction = (draftTexts[id] ?? node.instruction).trim()
      if (!instruction) return
      set((state) => ({
        nodes: state.nodes.map((candidate) =>
          candidate.id === id ? { ...candidate, instruction } : candidate
        ),
        draftTexts: without(state.draftTexts, id)
      }))
      void get().generate(id)
    },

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
      const instruction = (followUps[merge.origin] ?? '').trim()
      const created = get().branch(merge.sources, instruction)
      set((state) => ({ merge: null, followUps: { ...state.followUps, [merge.origin]: '' } }))
      if (instruction) void get().generate(created)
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

export const useGraphStore = createGraphStore(toolLoan as GraphNode[], api)

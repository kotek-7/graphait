import { create, type StoreApi, type UseBoundStore } from 'zustand'
import type { Activity, GenerationContext, GraphaitApi } from '../api/types'
import { conversationPath, generationContext } from '../domain/conversation'
import {
  addParent,
  appendBranch,
  canCutWire,
  canDeleteDraft,
  cutWire,
  removeDraft,
  wireDrop,
  type WireDrop
} from '../domain/graph'
import { CARD_WIDTH, COLUMN_GAP, ROW_GAP, type Position } from '../domain/layout'
import { restoreCheckpoints, type GraphNode, type ImportedFile, type NodeId } from '../domain/node'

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
  // 回答を生成中のノード。保存しない。
  answerActivity: Record<NodeId, Activity[]>
  answerPreviews: Record<NodeId, string>
  pending: NodeId[]
  // 生成に失敗したノードの、利用者に見せる message。次に生成を始めるときに消す。
  errors: Record<NodeId, string>
  documentActivity: Record<NodeId, Activity[]>
  documentPreviews: Record<NodeId, string>
  pendingDocuments: NodeId[]
  ship: (id: NodeId, fromDocument?: boolean) => void
  runShipStep: (id: NodeId) => Promise<void>
  generateDocument: (id: NodeId) => Promise<void>
  documentRoute: { target: NodeId; delays: ReadonlyMap<NodeId, number>; duration: number } | null
  revealDocument: NodeId | null
  readingDocument: boolean
  // 合流の参照元を選んでいる間の状態。origin は選択ボタンを押した回答で、常に先頭に入る。
  merge: { origin: NodeId; sources: NodeId[] } | null
  trace: (id: NodeId | null) => void
  enlarge: (id: NodeId | null, document?: boolean) => void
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
  // 選んでいるつなぎ（線）。切れるつなぎだけ選べる。ノードの選択とは、同時に持たない。
  selectedEdge: { source: NodeId; target: NodeId } | null
  selectEdge: (edge: { source: NodeId; target: NodeId } | null) => void
  // つなぎを切る。回答のない下書きに入る線だけ。
  cutWire: (sourceId: NodeId, targetId: NodeId) => void
  // 回答のない下書きを削除する。生成中の下書きや、回答済みのノードは削除しない。削除したノードの番号を返す。
  deleteDrafts: (ids: NodeId[]) => NodeId[]
  // 選択を置き換え、新しく選んだノードが見える位置へ視点を寄せる。キー操作で選択を移すときに使う。
  focusNode: (id: NodeId) => void
  clearSelection: () => void
  branch: (
    parentIds: NodeId[],
    instruction: string,
    position?: Position,
    operation?: Pick<GraphNode, 'shipStep' | 'fromDocument'>
  ) => NodeId
  addFile: (file: ImportedFile, position: Position) => void
  // 回答済みのノードを、回答のない下書きの参照元に加える。
  connect: (sourceId: NodeId, draftId: NodeId) => void
  // 出力ソケットから引いた線を落としたときの結果を反映する。起きたことと、その対象のノードを返す。
  // targetId が null なら空白。落とせない場所なら、何もせず null を返す。
  dropWire: (
    sourceId: NodeId,
    targetId: NodeId | null,
    position: Position
  ) => { kind: WireDrop['kind']; id: NodeId } | null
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

function withCheckpoints(context: GenerationContext[], nodes: GraphNode[]): GenerationContext[] {
  const refs = new Map(nodes.map((node) => [node.id, node.checkpoint]))
  return context.map((item) => {
    const checkpoint = 'id' in item && refs.get(item.id)
    return checkpoint ? { ...item, checkpoint } : item
  })
}

export function createGraphStore(
  initial: GraphNode[],
  graphaitApi: GraphaitApi = unconfiguredApi
): UseBoundStore<StoreApi<GraphState>> {
  return create<GraphState>()((set, get) => ({
    nodes: restoreCheckpoints(initial),
    heights: {},
    selection: [],
    selectedEdge: null,
    pendingReveal: null,
    needsLayout: true,
    traced: null,
    enlarged: null,
    followUps: {},
    answerActivity: {},
    answerPreviews: {},
    pending: [],
    errors: {},
    merge: null,
    documentRoute: null,
    revealDocument: null,
    readingDocument: false,

    documentActivity: {},
    documentPreviews: {},
    pendingDocuments: [],
    ship: (parentId, fromDocument = false) => {
      const parent = get().nodes.find((n) => n.id === parentId)
      if (!parent?.output) return
      const step = fromDocument || parent.shipStep === 'design' ? 'implementation' : 'design'
      const id = get().branch(
        [parentId],
        step === 'design' ? '設計文書を作成する()' : 'Ship()',
        undefined,
        { shipStep: step, fromDocument }
      )
      set({ enlarged: null })
      void get().runShipStep(id)
    },
    runShipStep: async (id) => {
      const draft = get().nodes.find((n) => n.id === id)
      if (!draft?.shipStep || draft.output || get().pending.includes(id)) return
      set((state) => ({ pending: [...state.pending, id], errors: without(state.errors, id) }))
      try {
        if (!graphaitApi.ship) throw new Error('Ship を利用できません。')
        const result = await graphaitApi.ship(id, (text, activity = []) =>
          set((state) => ({
            answerActivity: { ...state.answerActivity, [id]: activity },
            answerPreviews: { ...state.answerPreviews, [id]: text }
          }))
        )
        set((state) => ({
          nodes: state.nodes.map((n) =>
            n.id === id ? { ...n, output: result.output, snapshot: result.snapshot } : n
          )
        }))
        if (draft.shipStep === 'design') get().ship(id)
      } catch (e) {
        set((state) => ({
          errors: {
            ...state.errors,
            [id]: e instanceof Error ? e.message : '生成できませんでした。'
          }
        }))
      } finally {
        set((state) => ({
          answerActivity: without(state.answerActivity, id),
          answerPreviews: without(state.answerPreviews, id),
          pending: state.pending.filter((p) => p !== id)
        }))
      }
    },
    generateDocument: async (id) => {
      const { nodes, pendingDocuments } = get()
      const node = nodes.find((candidate) => candidate.id === id)
      if (!node?.output || node.artifact || pendingDocuments.includes(id)) return
      set((state) => ({
        pendingDocuments: [...state.pendingDocuments, id],
        errors: without(state.errors, id)
      }))
      try {
        const context = conversationPath(node, (key) =>
          nodes.find((candidate) => candidate.id === key)
        )
        const { output } = await graphaitApi.createArtifact(
          {
            targetId: id,
            sourceIds: [id],
            context: withCheckpoints(context, nodes)
          },
          (text, activity = []) =>
            set((state) => ({
              documentActivity: { ...state.documentActivity, [id]: activity },
              documentPreviews: { ...state.documentPreviews, [id]: text }
            }))
        )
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
        set((state) => ({
          documentActivity: without(state.documentActivity, id),
          documentPreviews: without(state.documentPreviews, id),
          pendingDocuments: state.pendingDocuments.filter((key) => key !== id)
        }))
      }
    },

    trace: (id) => {
      if (get().traced !== id) set({ traced: id })
    },

    enlarge: (id, document = false) => {
      set({ enlarged: id, readingDocument: document })
    },

    setFollowUp: (id, text) => set((state) => ({ followUps: { ...state.followUps, [id]: text } })),

    setDraftText: (id, text) =>
      set((state) => ({
        nodes: state.nodes.map((node) =>
          node.id === id && !node.output && !state.pending.includes(id)
            ? { ...node, instruction: text }
            : node
        )
      })),

    generate: async (id) => {
      const { nodes, pending } = get()
      const node = nodes.find((candidate) => candidate.id === id)
      if (!node || node.shipStep || node.output || pending.includes(id)) return
      set((state) => ({ pending: [...state.pending, id], errors: without(state.errors, id) }))
      try {
        const lookup = (key: NodeId): GraphNode | undefined => nodes.find((n) => n.id === key)
        const sources = node.parents.map((key) => {
          const parent = lookup(key)
          if (!parent?.output) throw new Error('参照先の回答が見つかりません。')
          return parent
        })
        const { output, checkpoint } = await graphaitApi.generate(
          {
            targetId: id,
            instruction: node.instruction,
            sourceIds: node.parents,
            context: withCheckpoints(generationContext(sources, lookup), nodes)
          },
          (text, activity = []) =>
            set((state) => ({
              answerActivity: { ...state.answerActivity, [id]: activity },
              answerPreviews: { ...state.answerPreviews, [id]: text }
            }))
        )
        set((state) => ({
          nodes: state.nodes.map((candidate) =>
            candidate.id === id ? { ...candidate, output, checkpoint } : candidate
          )
        }))
      } catch (error) {
        const message = error instanceof Error ? error.message : '回答を取得できませんでした。'
        set((state) => ({ errors: { ...state.errors, [id]: message } }))
      } finally {
        set((state) => ({
          answerActivity: without(state.answerActivity, id),
          answerPreviews: without(state.answerPreviews, id),
          pending: state.pending.filter((pendingId) => pendingId !== id)
        }))
      }
    },

    send: (parentIds, instruction) => {
      const id = get().branch(parentIds, instruction)
      void get().generate(id)
      return id
    },

    submitDraft: (id) => {
      const { nodes, pending } = get()
      const node = nodes.find((candidate) => candidate.id === id)
      if (!node || node.shipStep || node.output || pending.includes(id)) return
      const instruction = node.instruction.trim()
      if (!instruction) return
      set((state) => ({
        nodes: state.nodes.map((candidate) =>
          candidate.id === id ? { ...candidate, instruction } : candidate
        )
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

    hydrate: (nodes) => set({ nodes: restoreCheckpoints(nodes), needsLayout: false }),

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
          selection: selected ? [...state.selection, id] : state.selection.filter((s) => s !== id),
          // ノードを選んだら、つなぎの選択は外す。
          selectedEdge: selected ? null : state.selectedEdge
        }
      }),

    selectEdge: (edge) =>
      set((state) => {
        if (edge === null) return state.selectedEdge ? { selectedEdge: null } : state
        if (
          !canCutWire(state.nodes, edge.source, edge.target, (id) => state.pending.includes(id))
        ) {
          return state
        }
        return { selectedEdge: edge, selection: [] }
      }),

    cutWire: (sourceId, targetId) => {
      const { nodes, pending } = get()
      if (!canCutWire(nodes, sourceId, targetId, (id) => pending.includes(id))) return
      set({ nodes: cutWire(nodes, sourceId, targetId), selectedEdge: null })
    },

    deleteDrafts: (ids) => {
      const { nodes, pending } = get()
      const removable = [...new Set(ids)].filter((id) =>
        canDeleteDraft(nodes, id, (candidate) => pending.includes(candidate))
      )
      if (!removable.length) return []
      const gone = new Set(removable)
      set((state) => ({
        nodes: removable.reduce((rest, id) => removeDraft(rest, id), state.nodes),
        selection: state.selection.filter((id) => !gone.has(id)),
        followUps: Object.fromEntries(
          Object.entries(state.followUps).filter(([id]) => !gone.has(Number(id)))
        ),
        errors: Object.fromEntries(
          Object.entries(state.errors).filter(([id]) => !gone.has(Number(id)))
        )
      }))
      return removable
    },

    focusNode: (id) => {
      if (!get().nodes.some((node) => node.id === id)) return
      set({ selection: [id], selectedEdge: null, pendingReveal: id })
    },

    clearSelection: () => {
      if (get().selection.length || get().selectedEdge) set({ selection: [], selectedEdge: null })
    },

    branch: (parentIds, instruction, position, operation) => {
      const { nodes, heights } = get()
      const { nodes: next, created } = appendBranch(
        nodes,
        parentIds,
        instruction,
        {
          width: CARD_WIDTH,
          gapX: COLUMN_GAP,
          gapY: ROW_GAP,
          heightOf: (id) => heights[id] ?? 0
        },
        position
      )
      Object.assign(created, operation)
      set({ nodes: next, pendingReveal: created.id })
      return created.id
    },

    addFile: (file, position) =>
      set((state) => {
        const id = Math.max(0, ...state.nodes.map((node) => node.id)) + 1
        const output = JSON.stringify({ file: file.name, path: file.path, text: file.text })
        const node: GraphNode = {
          id,
          parents: [],
          ...position,
          file,
          instruction: file.name,
          output
        }
        return { nodes: [...state.nodes, node], selection: [id] }
      }),

    connect: (sourceId, draftId) =>
      set((state) => ({ nodes: addParent(state.nodes, draftId, sourceId) })),

    dropWire: (sourceId, targetId, position) => {
      const { nodes, pending } = get()
      const drop = wireDrop(nodes, sourceId, targetId, (id) => pending.includes(id))
      if (!drop) return null
      if (drop.kind === 'new') {
        return { kind: 'new', id: get().branch([sourceId], '', position) }
      }
      if (drop.kind === 'merge') {
        return { kind: 'merge', id: get().branch([sourceId, drop.target], '') }
      }
      get().connect(sourceId, drop.target)
      return { kind: 'connect', id: drop.target }
    },

    clearReveal: () => set({ pendingReveal: null })
  }))
}

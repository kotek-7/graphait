import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Background,
  BackgroundVariant,
  ReactFlow,
  Panel,
  useNodesInitialized,
  useReactFlow,
  useViewportStore,
  type Edge,
  type OnConnectEnd,
  type OnConnectStart,
  type OnNodesChange
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { focusAfterRender } from '../commands/focus'
import { canCutWire, wireDrop } from '../domain/graph'
import { CARD_WIDTH, COLUMN_GAP, ROW_GAP, layoutByDepth } from '../domain/layout'
import type { GraphNode, NodeId } from '../domain/node'
import { useGraphStore, useSpace } from '../persistence'
import { ChatNodeCard, type ChatFlowNode } from './ChatNodeCard'
import { ConnectionPreview } from './ConnectionPreview'
import { documentNodes } from './documentNodes'
import { DocumentNodeCard, type DocumentFlowNode } from './DocumentNodeCard'
import { useFileDrop } from './useFileDrop'
import { MergeBar } from './MergeBar'
import { SaveStatus } from './SaveStatus'
import { cardOwnsWheel } from './cardScroll'
import { createDeviceDetector } from './inputDevice'
import { revealViewport, zoomAt } from './viewport'
import { nodeAt, pointOf } from './wire'
import { WireEdge, type WireEdgeData } from './WireEdge'
import { useWireStore } from './wireStore'
import { wheelAction } from './wheel'

const nodeTypes = { chat: ChatNodeCard, document: DocumentNodeCard }
const edgeTypes = { wire: WireEdge }

// 正本はストア。React Flow へは、座標・選択・実測の高さを添えて渡す。
function toFlowNodes(
  graph: GraphNode[],
  heights: Record<NodeId, number>,
  selection: NodeId[]
): ChatFlowNode[] {
  return graph.map((chat) => {
    const height = heights[chat.id]
    return {
      id: String(chat.id),
      type: 'chat',
      position: { x: chat.x, y: chat.y },
      selected: selection.includes(chat.id),
      measured: height === undefined ? undefined : { width: CARD_WIDTH, height },
      data: { chat }
    }
  })
}

// 線は保存せず、各ノードの parents から引く。
// ポインターが乗ったノードへ入る線は、明るく太くして参照元をたどりやすくする。
function toEdges(
  graph: GraphNode[],
  traced: NodeId | null,
  route: ReadonlyMap<NodeId, number> | null,
  generating: NodeId[],
  selectedEdge: { source: NodeId; target: NodeId } | null
): Edge[] {
  return graph.flatMap((chat) =>
    chat.parents.map((parent) => ({
      id: `${parent}-${chat.id}`,
      type: 'wire',
      source: chat.fromDocument ? `document-${parent}` : String(parent),
      target: String(chat.id),
      selected: selectedEdge?.source === parent && selectedEdge.target === chat.id,
      data: {
        source: parent,
        target: chat.id,
        cuttable: canCutWire(graph, parent, chat.id, (id) => generating.includes(id))
      } satisfies WireEdgeData,
      ...(route?.has(chat.id)
        ? {
            className: 'document-route',
            style: {
              stroke: 'var(--color-document)',
              strokeWidth: 4,
              animationDelay: `${route.get(chat.id)}ms`
            }
          }
        : traced === chat.id
          ? { style: { stroke: 'var(--color-wire-hot)', strokeWidth: 4 } }
          : {})
    }))
  )
}

export function GraphCanvas(): React.JSX.Element {
  const { store: graphStore } = useSpace()
  const { onDrop, onDragOver, dropError } = useFileDrop()
  const graph = useGraphStore((state) => state.nodes)
  const heights = useGraphStore((state) => state.heights)
  const selection = useGraphStore((state) => state.selection)
  const pendingReveal = useGraphStore((state) => state.pendingReveal)
  const flowNodes = useMemo(
    () => toFlowNodes(graph, heights, selection),
    [graph, heights, selection]
  )
  const pending = useGraphStore((state) => state.pendingDocuments)
  const errors = useGraphStore((state) => state.errors)
  const [documentHeights, setDocumentHeights] = useState<Record<NodeId, number>>({})
  const [drag, setDrag] = useState<{ id: NodeId; x: number; y: number } | null>(null)
  const documents = useMemo(
    () => documentNodes(graph, heights, pending, errors, documentHeights, drag),
    [graph, heights, pending, errors, documentHeights, drag]
  )
  const nodes = useMemo(() => [...flowNodes, ...documents], [flowNodes, documents])
  const traced = useGraphStore((state) => state.traced)
  const generating = useGraphStore((state) => state.pending)
  const selectedEdge = useGraphStore((state) => state.selectedEdge)
  const route = useGraphStore((state) => state.documentRoute)
  const revealDocument = useGraphStore((state) => state.revealDocument)
  const activeRoute = useMemo(() => {
    if (route) return route.delays
    const byId = new Map(graph.map((n) => [n.id, n]))
    const delays = new Map<number, number>()
    function visit(id: number): void {
      const node = byId.get(id)
      if (!node || delays.has(id)) return
      delays.set(id, 0)
      node.parents.forEach(visit)
      delays.set(
        id,
        Math.min(400, Math.max(0, ...node.parents.map((p) => (delays.get(p) ?? 0) + 80)))
      )
    }
    for (const id of generating) if (byId.get(id)?.shipStep) visit(id)
    return delays
  }, [graph, generating, route])
  const edges = useMemo(
    () => [
      ...toEdges(graph, traced, activeRoute, generating, selectedEdge),
      ...documents.map((doc): Edge => ({
        id: `artifact-${doc.id}`,
        source: String(doc.data.chat.id),
        target: doc.id,
        style: { stroke: 'var(--color-document)', strokeDasharray: '5 4' }
      }))
    ],
    [graph, traced, activeRoute, documents, generating, selectedEdge]
  )

  useEffect(() => {
    if (!route) return
    const timer = window.setTimeout(() => {
      const state = graphStore.getState()
      if (state.documentRoute !== route) return
      graphStore.setState({ documentRoute: null, revealDocument: route.target })
      if (!state.errors[route.target]) void state.generateDocument(route.target)
    }, route.duration)
    return () => {
      clearTimeout(timer)
    }
  }, [graphStore, route])
  const initialized = useNodesInitialized()
  const { fitView, getViewport, setViewport, screenToFlowPosition } = useReactFlow()
  const width = useViewportStore((state) => state.width)
  const height = useViewportStore((state) => state.height)
  const laidOut = useRef(false)
  const press = useRef<{ x: number; y: number } | null>(null)
  const container = useRef<HTMLDivElement>(null)
  const stopTracking = useRef<(() => void) | null>(null)

  // 出力ソケットから線を引き始めたら、ポインターの下のカードを追って、落としたときに起きることを予告する。
  const onConnectStart = useCallback<OnConnectStart>(
    (_event, { nodeId }) => {
      if (nodeId === null) return
      const source = Number(nodeId)
      const { set } = useWireStore.getState()
      set({ source, target: null, kind: 'new' })
      const track = (event: PointerEvent): void => {
        const hit = nodeAt(event.clientX, event.clientY)
        if (hit === 'ignore') return set({ source, target: null, kind: null })
        const { nodes, pending } = graphStore.getState()
        const drop = wireDrop(nodes, source, hit, (id) => pending.includes(id))
        set({ source, target: hit, kind: drop?.kind ?? null })
      }
      window.addEventListener('pointermove', track)
      stopTracking.current = () => window.removeEventListener('pointermove', track)
    },
    [graphStore]
  )

  // 線を落とした場所で、新しいカードを出す（空白）、合流する（別の回答）、下書きに接続する（下書き）。
  // 新しく出した下書きは、すぐ書き始められるよう、入力欄にフォーカスを移す。
  const onConnectEnd = useCallback<OnConnectEnd>(
    (event, { fromNode }) => {
      stopTracking.current?.()
      stopTracking.current = null
      useWireStore.getState().set(null)
      if (!fromNode || fromNode.type !== 'chat') return
      const point = pointOf(event)
      const hit = nodeAt(point.x, point.y)
      if (hit === 'ignore') return
      const flow = screenToFlowPosition(point)
      const result = graphStore
        .getState()
        .dropWire(Number(fromNode.id), hit, { x: flow.x - CARD_WIDTH / 2, y: flow.y })
      if (result && result.kind !== 'connect') focusAfterRender(result.id)
    },
    [graphStore, screenToFlowPosition]
  )

  const onNodesChange = useCallback<OnNodesChange<ChatFlowNode | DocumentFlowNode>>(
    (changes) => {
      const store = graphStore.getState()
      for (const change of changes) {
        if ('id' in change && change.id.startsWith('document-')) {
          const id = Number(change.id.slice('document-'.length))
          if (change.type === 'dimensions' && change.dimensions) {
            const height = change.dimensions.height
            setDocumentHeights((old) => (old[id] === height ? old : { ...old, [id]: height }))
          } else if (change.type === 'position' && change.position) {
            const { x, y } = change.position
            if (change.dragging) setDrag({ id, x, y })
            else {
              graphStore.setState((state) => ({
                nodes: state.nodes.map((node) =>
                  node.id === id ? { ...node, documentPosition: { x, y } } : node
                )
              }))
              setDrag(null)
            }
          }
          continue
        }
        if (change.type === 'position' && change.position) {
          store.moveNode(Number(change.id), change.position)
        } else if (change.type === 'dimensions' && change.dimensions) {
          store.setHeight(Number(change.id), change.dimensions.height)
        } else if (change.type === 'select') {
          store.select(Number(change.id), change.selected)
        }
      }
    },
    [graphStore]
  )

  // カードの高さは描画後にしか分からない。実測してから配置し、全体を表示する。
  useEffect(() => {
    if (!initialized || laidOut.current) return
    laidOut.current = true
    const { nodes, heights: measured, needsLayout, applyLayout } = graphStore.getState()
    if (needsLayout) {
      applyLayout(
        layoutByDepth(nodes, {
          width: CARD_WIDTH,
          gapX: COLUMN_GAP,
          gapY: ROW_GAP,
          heightOf: (id) => measured[id] ?? 0
        })
      )
    }
    requestAnimationFrame(() => fitView({ padding: 0.12 }))
  }, [initialized, fitView, graphStore])

  // 新しいノードは、倍率を保ったまま見える分だけ視点を動かす。高さが分かるまで待つ。
  useEffect(() => {
    if (pendingReveal === null) return
    const node = graph.find((candidate) => candidate.id === pendingReveal)
    const nodeHeight = heights[pendingReveal]
    if (!node || nodeHeight === undefined) return
    graphStore.getState().clearReveal()
    const box = { x: node.x, y: node.y, width: node.width ?? CARD_WIDTH, height: nodeHeight }
    void setViewport(revealViewport(getViewport(), box, { width, height }), { duration: 200 })
  }, [graphStore, pendingReveal, graph, heights, width, height, getViewport, setViewport])

  useEffect(() => {
    if (revealDocument === null) return
    const doc = documents.find((node) => node.data.chat.id === revealDocument)
    const measured = documentHeights[revealDocument]
    if (!doc || !measured) return
    graphStore.setState({ revealDocument: null })
    const box = { ...doc.position, width: CARD_WIDTH, height: measured }
    void setViewport(revealViewport(getViewport(), box, { width, height }), {
      duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 200
    })
  }, [
    revealDocument,
    documents,
    documentHeights,
    graphStore,
    width,
    height,
    getViewport,
    setViewport
  ])

  // ホイールの意味は、マウスかトラックパッドかで変わる。React Flow の標準の割り当てでは
  // 表せないので、ホイールは自前で受け、視点を直接動かす。
  useEffect(() => {
    const element = container.current
    if (!element) return
    const detector = createDeviceDetector()
    const onWheel = (event: WheelEvent): void => {
      const target = event.target instanceof Element ? event.target : null
      // 下書きの入力欄は、そのままスクロールさせる。
      if (target?.closest('textarea') && !event.ctrlKey && !event.shiftKey) return
      // カードの本文にポインターがあり、スクロールできるなら、本文をスクロールさせる。
      const scroller = target?.closest<HTMLElement>('[data-card-scroll]')
      if (scroller && cardOwnsWheel(scroller, event)) return
      event.preventDefault()
      const action = wheelAction(detector.detect(event), event, element.clientHeight)
      if (!action) return
      const viewport = getViewport()
      if (action.type === 'pan') {
        void setViewport({ ...viewport, x: viewport.x + action.dx, y: viewport.y + action.dy })
        return
      }
      const bounds = element.getBoundingClientRect()
      const point = { x: event.clientX - bounds.left, y: event.clientY - bounds.top }
      void setViewport(zoomAt(viewport, action.factor, point))
    }
    element.addEventListener('wheel', onWheel, { passive: false })
    return () => element.removeEventListener('wheel', onWheel)
  }, [getViewport, setViewport])

  return (
    <ReactFlow
      ref={container}
      nodes={nodes}
      edges={edges}
      nodeTypes={nodeTypes}
      edgeTypes={edgeTypes}
      onEdgeClick={(_event, edge) => {
        const wire = edge.data as WireEdgeData | undefined
        if (edge.type === 'wire' && wire?.cuttable) {
          graphStore.getState().selectEdge({ source: wire.source, target: wire.target })
        }
      }}
      onPaneClick={() => graphStore.getState().selectEdge(null)}
      onNodesChange={onNodesChange}
      onDragOver={onDragOver}
      onDrop={onDrop}
      onPointerDownCapture={(event) => {
        press.current = { x: event.clientX, y: event.clientY }
      }}
      onNodeDragStart={() => {
        press.current = null
      }}
      onNodeClick={(event, node) => {
        const start = press.current
        if (!start || Math.hypot(event.clientX - start.x, event.clientY - start.y) > 5) return
        if (event.button !== 0 || event.shiftKey || event.ctrlKey || event.metaKey || event.altKey)
          return
        if (
          !(event.target instanceof Element) ||
          event.target.closest('button, a, input, textarea, select, .react-flow__handle')
        )
          return
        if (window.getSelection()?.type === 'Range') return

        const state = graphStore.getState()
        const { chat } = node.data
        const document = node.type === 'document'
        if (state.merge || (!document && !chat.output && !state.answerPreviews[chat.id])) return
        state.enlarge(chat.id, document)
      }}
      minZoom={0.2}
      maxZoom={2}
      nodesConnectable
      isValidConnection={() => false}
      connectionLineComponent={ConnectionPreview}
      onConnectStart={onConnectStart}
      onConnectEnd={onConnectEnd}
      deleteKeyCode={null}
      disableKeyboardA11y
      panActivationKeyCode={null}
      panOnDrag={[1]}
      panOnScroll={false}
      zoomOnScroll={false}
      zoomOnPinch={false}
      zoomOnDoubleClick={false}
      selectionOnDrag
    >
      <Background variant={BackgroundVariant.Dots} gap={20} size={1.5} color="var(--color-grid)" />
      {dropError && (
        <Panel position="top-center">
          <div role="alert" className="rounded bg-card p-2 text-error">
            {dropError}
          </div>
        </Panel>
      )}
      <MergeBar />
      <SaveStatus />
    </ReactFlow>
  )
}

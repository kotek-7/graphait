import { useCallback, useEffect, useMemo, useRef } from 'react'
import {
  Background,
  BackgroundVariant,
  ReactFlow,
  useNodesInitialized,
  useReactFlow,
  useViewportStore,
  type Edge,
  type OnNodesChange
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { CARD_WIDTH, COLUMN_GAP, ROW_GAP, layoutByDepth } from '../domain/layout'
import type { GraphNode, NodeId } from '../domain/node'
import { useGraphStore, useSpace } from '../persistence'
import { ChatNodeCard, type ChatFlowNode } from './ChatNodeCard'
import { MergeBar } from './MergeBar'
import { SaveStatus } from './SaveStatus'
import { createDeviceDetector } from './inputDevice'
import { revealViewport, zoomAt } from './viewport'
import { wheelAction } from './wheel'

const nodeTypes = { chat: ChatNodeCard }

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
  route: ReadonlyMap<NodeId, number> | null
): Edge[] {
  return graph.flatMap((chat) =>
    chat.parents.map((parent) => ({
      id: `${parent}-${chat.id}`,
      source: String(parent),
      target: String(chat.id),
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
  const graph = useGraphStore((state) => state.nodes)
  const heights = useGraphStore((state) => state.heights)
  const selection = useGraphStore((state) => state.selection)
  const pendingReveal = useGraphStore((state) => state.pendingReveal)
  const flowNodes = useMemo(
    () => toFlowNodes(graph, heights, selection),
    [graph, heights, selection]
  )
  const traced = useGraphStore((state) => state.traced)
  const route = useGraphStore((state) => state.documentRoute)
  const edges = useMemo(() => toEdges(graph, traced, route), [graph, traced, route])
  const initialized = useNodesInitialized()
  const { fitView, getViewport, setViewport } = useReactFlow()
  const width = useViewportStore((state) => state.width)
  const height = useViewportStore((state) => state.height)
  const laidOut = useRef(false)
  const container = useRef<HTMLDivElement>(null)

  const onNodesChange = useCallback<OnNodesChange<ChatFlowNode>>(
    (changes) => {
      const store = graphStore.getState()
      for (const change of changes) {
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

  // ホイールの意味は、マウスかトラックパッドかで変わる。React Flow の標準の割り当てでは
  // 表せないので、ホイールは自前で受け、視点を直接動かす。
  useEffect(() => {
    const element = container.current
    if (!element) return
    const detector = createDeviceDetector()
    const onWheel = (event: WheelEvent): void => {
      // 下書きの入力欄は、そのままスクロールさせる。
      const inField = event.target instanceof Element && event.target.closest('textarea')
      if (inField && !event.ctrlKey && !event.shiftKey) return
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
      nodes={flowNodes}
      edges={edges}
      nodeTypes={nodeTypes}
      onNodesChange={onNodesChange}
      minZoom={0.2}
      maxZoom={2}
      nodesConnectable={false}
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
      <MergeBar />
      <SaveStatus />
    </ReactFlow>
  )
}

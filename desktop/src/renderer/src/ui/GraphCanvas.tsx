import { useEffect, useMemo, useRef } from 'react'
import {
  Background,
  BackgroundVariant,
  ReactFlow,
  ReactFlowProvider,
  useNodesInitialized,
  useNodesState,
  useReactFlow,
  type Edge
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { layoutByDepth } from '../domain/layout'
import type { GraphNode } from '../domain/node'
import { CARD_WIDTH, ChatNodeCard, type ChatFlowNode } from './ChatNodeCard'

const nodeTypes = { chat: ChatNodeCard }

function toFlowNodes(graph: GraphNode[]): ChatFlowNode[] {
  return graph.map((chat) => ({
    id: String(chat.id),
    type: 'chat',
    position: { x: chat.x, y: chat.y },
    data: { chat }
  }))
}

// 線は保存せず、各ノードの parents から引く。
function toEdges(graph: GraphNode[]): Edge[] {
  return graph.flatMap((chat) =>
    chat.parents.map((parent) => ({
      id: `${parent}-${chat.id}`,
      source: String(parent),
      target: String(chat.id)
    }))
  )
}

function Canvas({ graph }: { graph: GraphNode[] }): React.JSX.Element {
  const [nodes, setNodes, onNodesChange] = useNodesState(toFlowNodes(graph))
  const edges = useMemo(() => toEdges(graph), [graph])
  const initialized = useNodesInitialized()
  const { fitView } = useReactFlow()
  const laidOut = useRef(false)

  // カードの高さは描画後にしか分からない。実測してから配置し、全体を表示する。
  useEffect(() => {
    if (!initialized || laidOut.current) return
    laidOut.current = true
    const heights = new Map(nodes.map((node) => [Number(node.id), node.measured?.height ?? 0]))
    const positions = layoutByDepth(graph, {
      width: CARD_WIDTH,
      gapX: 44,
      gapY: 80,
      heightOf: (id) => heights.get(id) ?? 0
    })
    setNodes((current) =>
      current.map((node) => ({
        ...node,
        position: positions.get(Number(node.id)) ?? node.position
      }))
    )
    requestAnimationFrame(() => fitView({ padding: 0.12 }))
  }, [initialized, nodes, graph, setNodes, fitView])

  return (
    <ReactFlow
      nodes={nodes}
      edges={edges}
      nodeTypes={nodeTypes}
      onNodesChange={onNodesChange}
      minZoom={0.2}
      maxZoom={2}
      nodesConnectable={false}
      deleteKeyCode={null}
      panOnDrag={[1]}
      panOnScroll
      selectionOnDrag
    >
      <Background variant={BackgroundVariant.Dots} gap={20} size={1.5} />
    </ReactFlow>
  )
}

export function GraphCanvas({ graph }: { graph: GraphNode[] }): React.JSX.Element {
  return (
    <ReactFlowProvider>
      <Canvas graph={graph} />
    </ReactFlowProvider>
  )
}

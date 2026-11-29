import {
  BaseEdge,
  EdgeLabelRenderer,
  getBezierPath,
  useViewport,
  type Edge,
  type EdgeProps
} from '@xyflow/react'
import type { NodeId } from '../domain/node'
import { useGraphStore } from '../persistence'
import { Icon } from './Icon'
import { Tooltip } from './Tooltip'

// 親から子へのつなぎ（線）。切れるつなぎ（回答のない下書きに入る線）は、押すと選べて、
// 線の真ん中に「×」が出る。選んでいる間は、Delete・Backspace・x のキーでも切れる。
export interface WireEdgeData extends Record<string, unknown> {
  source: NodeId
  target: NodeId
  cuttable: boolean
}

export type WireFlowEdge = Edge<WireEdgeData, 'wire'>

export function WireEdge({
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  style,
  selected,
  data
}: EdgeProps<WireFlowEdge>): React.JSX.Element {
  const cutWire = useGraphStore((state) => state.cutWire)
  const { zoom } = useViewport()
  const [path, labelX, labelY] = getBezierPath({
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition
  })
  const picked = Boolean(selected && data?.cuttable)
  // ボタンは、グラフを縮小しても押せる大きさを保つ。
  const scale = Math.min(2, 1 / Math.max(zoom, 0.01))

  return (
    <>
      {/* 「×」が出ている間は、線がボタンの上に重なって、押せなくなる。線の当たり判定をなくし、
          クリックがボタンに届くようにする。線の選択は、余白を押すか Esc で外せる。 */}
      <BaseEdge
        path={path}
        interactionWidth={picked ? 0 : 24}
        style={{
          ...style,
          ...(picked
            ? { stroke: 'var(--color-accent)', strokeWidth: 4, pointerEvents: 'none' as const }
            : {})
        }}
      />
      {picked && data && (
        <EdgeLabelRenderer>
          <div
            className="nodrag nopan"
            style={{
              position: 'absolute',
              pointerEvents: 'all',
              transform: `translate(${labelX}px, ${labelY}px) translate(-50%, -50%) scale(${scale})`
            }}
          >
            <Tooltip label="つなぎを切る（Delete）">
              <button
                type="button"
                aria-label="つなぎを切る"
                className="grid size-7 place-items-center rounded-full border border-accent bg-card text-accent shadow-card hover:bg-button-hover"
                onClick={() => cutWire(data.source, data.target)}
              >
                <Icon name="cancel" className="size-3.5" />
              </button>
            </Tooltip>
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  )
}

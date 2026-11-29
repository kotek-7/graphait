import type { ConnectionLineComponentProps } from '@xyflow/react'
import { CARD_WIDTH } from '../domain/layout'
import { useWireStore } from './wireStore'

// 出力ソケットから引いている線。空白の上では、新しいカードが出る位置を、破線の枠で予告する。
// 線の形は、旧版と同じ式。
export function ConnectionPreview({
  fromX,
  fromY,
  toX,
  toY
}: ConnectionLineComponentProps): React.JSX.Element {
  const kind = useWireStore((state) => state.wire?.kind ?? null)
  const reach = Math.max(50, Math.abs(toY - fromY) * 0.47)
  const path = `M ${fromX} ${fromY} C ${fromX} ${fromY + reach} ${toX} ${toY - reach} ${toX} ${toY}`

  return (
    <g>
      <path
        d={path}
        fill="none"
        strokeWidth={3}
        strokeDasharray="6 4"
        style={{ stroke: 'var(--color-wire-hot)' }}
      />
      {kind === 'new' && (
        <rect
          x={toX - CARD_WIDTH / 2}
          y={toY}
          width={CARD_WIDTH}
          height={100}
          rx={11}
          fill="none"
          strokeWidth={1.5}
          strokeDasharray="6 4"
          style={{ stroke: 'var(--color-accent)' }}
        />
      )}
    </g>
  )
}

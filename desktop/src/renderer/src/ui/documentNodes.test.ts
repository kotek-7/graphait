import { expect, it } from 'vitest'
import { CARD_WIDTH, COLUMN_GAP, ROW_GAP } from '../domain/layout'
import type { GraphNode } from '../domain/node'
import { documentNodes } from './documentNodes'

it('既存の会話を避けて文書を配置し、生成完了後も同じノードを使う', () => {
  const source: GraphNode = { id: 1, parents: [], instruction: '質問', output: '回答', x: 0, y: 0 }
  const child = { ...source, id: 2, parents: [1], y: 180 + ROW_GAP }
  const heights = { 1: 180, 2: 180 }
  const pending = documentNodes([source, child], heights, [1], {}, {}, null)
  expect(pending).toHaveLength(1)
  expect(pending[0]).toMatchObject({
    id: 'document-1',
    position: { x: CARD_WIDTH + COLUMN_GAP, y: child.y }
  })
  const saved: GraphNode = {
    ...source,
    artifact: { kind: 'design', markdown: '# 文書' },
    documentPosition: { x: 700, y: 300 }
  }
  const restored = documentNodes([saved, child], heights, [], {}, {}, null)
  expect(restored).toHaveLength(1)
  expect(restored[0]).toMatchObject({ id: pending[0].id, position: saved.documentPosition })
})

import { describe, expect, it } from 'vitest'
import type { GraphNode } from '../domain/node'
import { diffNodes } from './diff'

const node = (id: number, patch: Partial<GraphNode> = {}): GraphNode => ({
  id,
  parents: [],
  instruction: `指示${id}`,
  output: `回答${id}`,
  x: 0,
  y: 0,
  ...patch
})

describe('diffNodes', () => {
  it('変化がなければ何も返さない', () => {
    const nodes = [node(1), node(2)]
    expect(diffNodes(nodes, nodes)).toEqual([])
    expect(
      diffNodes(
        nodes,
        nodes.map((n) => ({ ...n }))
      )
    ).toEqual([])
  })

  it('増えたノードは upsert にする', () => {
    const added = node(2, { parents: [1], output: '' })
    expect(diffNodes([node(1)], [node(1), added])).toEqual([{ type: 'upsert-node', node: added }])
  })

  it('座標だけが変わったら move にまとめる', () => {
    const before = [node(1), node(2), node(3)]
    const after = [{ ...before[0], x: 5 }, before[1], { ...before[2], y: 9 }]
    expect(diffNodes(before, after)).toEqual([
      {
        type: 'move-nodes',
        positions: [
          { id: 1, x: 5, y: 0 },
          { id: 3, x: 0, y: 9 }
        ]
      }
    ])
  })

  it('中身が変わったら upsert にする', () => {
    const before = [node(1, { output: '' })]
    const after = [{ ...before[0], output: '回答が届いた' }]
    expect(diffNodes(before, after)).toEqual([{ type: 'upsert-node', node: after[0] }])
  })

  it('中身と座標が同時に変わっても upsert の一つで足りる', () => {
    const before = [node(1)]
    const after = [{ ...before[0], instruction: '直した', x: 4 }]
    expect(diffNodes(before, after)).toEqual([{ type: 'upsert-node', node: after[0] }])
  })

  it('参照元が変わったら upsert にする', () => {
    const before = [node(2, { parents: [1] })]
    const after = [{ ...before[0], parents: [1, 3] }]
    expect(diffNodes(before, after)).toEqual([{ type: 'upsert-node', node: after[0] }])
  })

  it('消えたノードは remove にまとめる', () => {
    expect(diffNodes([node(1), node(2), node(3)], [node(1)])).toEqual([
      { type: 'remove-nodes', ids: [2, 3] }
    ])
  })
})

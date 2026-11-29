import { describe, expect, it } from 'vitest'
import { moveSelection } from './navigation'
import type { GraphNode } from './node'
import branchMerge from './fixtures/branch-merge.json'

const node = (id: number, parents: number[], x: number, y: number): GraphNode => ({
  id,
  parents,
  instruction: `指示${id}`,
  output: `回答${id}`,
  x,
  y
})

// デモと同じ形: 1 → 2・3 → 4
const demo = [
  node(1, [], 0, 0),
  node(2, [1], -262, 520),
  node(3, [1], 262, 520),
  node(4, [2, 3], 0, 930)
]

describe('moveSelection', () => {
  it('上は参照元、下は子へ移る', () => {
    expect(moveSelection(demo, 1, 'down')).toBe(2)
    expect(moveSelection(demo, 2, 'down')).toBe(4)
    expect(moveSelection(demo, 4, 'up')).toBe(2)
    expect(moveSelection(demo, 2, 'up')).toBe(1)
  })

  it('左右は、同じ段の隣へ移る', () => {
    expect(moveSelection(demo, 2, 'right')).toBe(3)
    expect(moveSelection(demo, 3, 'left')).toBe(2)
  })

  it('端や行き止まりでは、移らない（null）', () => {
    expect(moveSelection(demo, 1, 'up')).toBeNull()
    expect(moveSelection(demo, 4, 'down')).toBeNull()
    expect(moveSelection(demo, 2, 'left')).toBeNull()
    expect(moveSelection(demo, 3, 'right')).toBeNull()
    expect(moveSelection(demo, 1, 'left')).toBeNull()
  })

  it('何も選んでいないときは、最も上で最も左のノードを選ぶ', () => {
    for (const direction of ['up', 'down', 'left', 'right'] as const) {
      expect(moveSelection(demo, null, direction)).toBe(1)
    }
    expect(moveSelection(demo, 99, 'down')).toBe(1)
  })

  it('子が複数あるときは、最も左の子へ移る', () => {
    const nodes = [node(1, [], 0, 0), node(2, [1], 300, 500), node(3, [1], -300, 500)]
    expect(moveSelection(nodes, 1, 'down')).toBe(3)
  })

  it('同じ段は、親が違っても、横に並ぶ順で移る', () => {
    const nodes = [
      node(1, [], 0, 0),
      node(2, [], 600, 0),
      node(3, [1], 0, 500),
      node(4, [2], 600, 500)
    ]
    expect(moveSelection(nodes, 3, 'right')).toBe(4)
    expect(moveSelection(nodes, 1, 'right')).toBe(2)
  })

  it('ノードがなければ null', () => {
    expect(moveSelection([], null, 'down')).toBeNull()
  })

  it('デモの全ノードから、どの向きでも例外なく動く', () => {
    const nodes = branchMerge as GraphNode[]
    for (const n of nodes) {
      for (const direction of ['up', 'down', 'left', 'right'] as const) {
        expect(() => moveSelection(nodes, n.id, direction)).not.toThrow()
      }
    }
  })

  it('循環していても、止まらずに動く', () => {
    const nodes = [node(1, [2], 0, 0), node(2, [1], 300, 0)]
    expect(() => moveSelection(nodes, 1, 'right')).not.toThrow()
  })
})

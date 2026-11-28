import { describe, expect, it } from 'vitest'
import { layoutByDepth } from './layout'
import type { GraphNode } from './node'
import branchMerge from './fixtures/branch-merge.json'

const node = (id: number, parents: number[] = [], y = 0): GraphNode => ({
  id,
  parents,
  instruction: `指示${id}`,
  output: `回答${id}`,
  x: 0,
  y
})

const options = { width: 100, gapX: 20, gapY: 50, heightOf: () => 200 }

describe('layoutByDepth', () => {
  it('親を上、子を下に段で並べる', () => {
    const positions = layoutByDepth([node(1), node(2, [1]), node(3, [2])], options)
    expect([1, 2, 3].map((id) => positions.get(id)?.y)).toEqual([0, 250, 500])
  })

  it('同じ段は中央に寄せて横に並べる', () => {
    const positions = layoutByDepth([node(1), node(2, [1]), node(3, [1])], options)
    expect(positions.get(1)?.x).toBe(0)
    expect(positions.get(2)?.x).toBe(-60)
    expect(positions.get(3)?.x).toBe(60)
  })

  it('同じ段の順は、現在の y の昇順を保つ', () => {
    const positions = layoutByDepth([node(1), node(2, [1], 40), node(3, [1], 10)], options)
    expect(positions.get(3)?.x).toBe(-60)
    expect(positions.get(2)?.x).toBe(60)
  })

  it('合流するノードは、最も深い親の次の段に置く', () => {
    const positions = layoutByDepth([node(1), node(2, [1]), node(3, [2]), node(4, [1, 3])], options)
    expect(positions.get(4)?.y).toBe(750)
  })

  it('段の高さは、その段で最も高いノードに合わせる', () => {
    const heights: Record<number, number> = { 1: 100, 2: 300, 3: 120 }
    const positions = layoutByDepth([node(1), node(2, [1]), node(3, [1]), node(4, [2, 3])], {
      ...options,
      heightOf: (id) => heights[id] ?? 0
    })
    expect(positions.get(2)?.y).toBe(150)
    expect(positions.get(4)?.y).toBe(150 + 300 + 50)
  })

  it('循環していればエラーにする', () => {
    expect(() => layoutByDepth([node(1, [2]), node(2, [1])], options)).toThrow(
      '接続が循環しています。'
    )
  })

  it('参照先がなければエラーにする', () => {
    expect(() => layoutByDepth([node(1, [9])], options)).toThrow('参照先のノードが見つかりません。')
  })

  it('分岐して合流するグラフは 3 段になる', () => {
    const positions = layoutByDepth(branchMerge as GraphNode[], options)
    expect([1, 2, 3, 4].map((id) => positions.get(id)?.y)).toEqual([0, 250, 250, 500])
  })
})

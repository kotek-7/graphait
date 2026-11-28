import { describe, expect, it } from 'vitest'
import { appendBranch, branchPosition } from './graph'
import type { GraphNode } from './node'

const node = (
  id: number,
  x: number,
  y: number,
  parents: number[] = [],
  output = `回答${id}`
): GraphNode => ({ id, parents, instruction: `指示${id}`, output, x, y })

const options = { width: 100, gapX: 20, gapY: 50, heightOf: () => 200 }

describe('branchPosition', () => {
  it('親の真下に、親の下端から間隔を空けて置く', () => {
    const parent = node(1, 40, 10)
    expect(branchPosition([parent], [parent], options)).toEqual({ x: 40, y: 260 })
  })

  it('同じ高さに先客がいれば、その右へずらす', () => {
    const parent = node(1, 0, 0)
    const sibling = node(2, 0, 250, [1])
    expect(branchPosition([parent, sibling], [parent], options)).toEqual({ x: 120, y: 250 })
  })

  it('離れた段のノードは避けない', () => {
    const parent = node(1, 0, 0)
    const far = node(2, 0, 900, [1])
    expect(branchPosition([parent, far], [parent], options)).toEqual({ x: 0, y: 250 })
  })

  it('複数の親の中央の真下に置く', () => {
    const a = node(1, 0, 0)
    const b = node(2, 200, 100)
    expect(branchPosition([a, b], [a, b], options)).toEqual({ x: 100, y: 350 })
  })

  it('親の幅が標準と違っても、中心を基準にする', () => {
    const wide = { ...node(1, 0, 0), width: 300 }
    expect(branchPosition([wide], [wide], options)).toEqual({ x: 100, y: 250 })
  })
})

describe('appendBranch', () => {
  it('回答済みのノードを親に、空の回答を持つ子を足す', () => {
    const parent = node(1, 0, 0)
    const { nodes, created } = appendBranch([parent], [1], '続きの指示', options)
    expect(created).toMatchObject({ id: 2, parents: [1], instruction: '続きの指示', output: '' })
    expect(nodes).toEqual([parent, created])
  })

  it('id は既存の最大値の次になる', () => {
    const { created } = appendBranch([node(1, 0, 0), node(7, 0, 300, [1])], [7], 'x', options)
    expect(created.id).toBe(8)
  })

  it('同じ親から続けて分岐すると、横に並ぶ', () => {
    const parent = node(1, 0, 0)
    const first = appendBranch([parent], [1], 'a', options)
    const second = appendBranch(first.nodes, [1], 'b', options)
    expect(second.created.y).toBe(first.created.y)
    expect(second.created.x).toBeGreaterThan(first.created.x)
  })

  it('複数の親を指定すると合流になる。重複は除く', () => {
    const { created } = appendBranch(
      [node(1, 0, 0), node(2, 200, 0)],
      [1, 2, 1],
      '合わせて',
      options
    )
    expect(created.parents).toEqual([1, 2])
  })

  it('入力のノード配列を書き換えない', () => {
    const nodes = [node(1, 0, 0)]
    appendBranch(nodes, [1], 'x', options)
    expect(nodes).toHaveLength(1)
  })

  it('親が下書きならエラーにする', () => {
    expect(() => appendBranch([node(1, 0, 0, [], '')], [1], 'x', options)).toThrow(
      '参照先の回答が見つかりません。'
    )
  })

  it('親が存在しなければエラーにする', () => {
    expect(() => appendBranch([node(1, 0, 0)], [9], 'x', options)).toThrow(
      '参照先の回答が見つかりません。'
    )
  })

  it('親が空ならエラーにする', () => {
    expect(() => appendBranch([node(1, 0, 0)], [], 'x', options)).toThrow(
      '参照元の回答を選んでください。'
    )
  })
})

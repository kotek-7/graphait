import { describe, expect, it } from 'vitest'
import {
  addParent,
  appendBranch,
  branchPosition,
  canCutWire,
  canDeleteDraft,
  cutWire,
  removeDraft,
  wireDrop
} from './graph'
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

describe('appendBranch の位置の指定', () => {
  it('位置を指定すると、その位置に置く', () => {
    const { created } = appendBranch([node(1, 0, 0)], [1], '', options, { x: 321, y: 654 })
    expect(created).toMatchObject({ x: 321, y: 654, parents: [1] })
  })

  it('位置を指定しても、親は回答済みでなければならない', () => {
    expect(() => appendBranch([node(1, 0, 0, [], '')], [1], '', options, { x: 0, y: 0 })).toThrow(
      '参照先の回答が見つかりません。'
    )
  })
})

describe('addParent', () => {
  const draft = node(3, 0, 300, [1], '')

  it('下書きの参照元に、回答済みのノードを加える。元の配列は書き換えない', () => {
    const nodes = [node(1, 0, 0), node(2, 200, 0), draft]
    const next = addParent(nodes, 3, 2)
    expect(next.find((n) => n.id === 3)?.parents).toEqual([1, 2])
    expect(nodes[2].parents).toEqual([1])
  })

  it('回答済みのノードにも、すでに参照しているノードにも加えられない', () => {
    const nodes = [node(1, 0, 0), node(2, 200, 0), draft]
    expect(() => addParent(nodes, 2, 1)).toThrow('下書きだけです')
    expect(() => addParent(nodes, 3, 1)).toThrow('すでに接続')
  })

  it('参照元は、回答済みでなければならない', () => {
    const nodes = [node(1, 0, 0), node(2, 200, 0, [], ''), draft]
    expect(() => addParent(nodes, 3, 2)).toThrow('参照先の回答が見つかりません。')
    expect(() => addParent(nodes, 3, 99)).toThrow('参照先の回答が見つかりません。')
  })
})

describe('wireDrop', () => {
  const nodes = [
    node(1, 0, 0),
    node(2, 300, 0),
    node(3, 0, 300, [1], ''),
    node(4, 300, 300, [], '')
  ]
  const idle = (): boolean => false

  it('空白に落とすと、新しい下書き', () => {
    expect(wireDrop(nodes, 1, null, idle)).toEqual({ kind: 'new' })
  })

  it('別の回答に落とすと、合流', () => {
    expect(wireDrop(nodes, 1, 2, idle)).toEqual({ kind: 'merge', target: 2 })
  })

  it('下書きに落とすと、その下書きに接続する', () => {
    expect(wireDrop(nodes, 1, 4, idle)).toEqual({ kind: 'connect', target: 4 })
  })

  it('自分自身には落とせない', () => {
    expect(wireDrop(nodes, 1, 1, idle)).toBeNull()
  })

  it('すでに参照している下書きには落とせない', () => {
    expect(wireDrop(nodes, 1, 3, idle)).toBeNull()
  })

  it('生成中の下書きには落とせない', () => {
    expect(wireDrop(nodes, 1, 4, (id) => id === 4)).toBeNull()
  })

  it('存在しないノードには落とせない', () => {
    expect(wireDrop(nodes, 1, 99, idle)).toBeNull()
  })
})

describe('removeDraft', () => {
  const nodes = [node(1, 0, 0), node(2, 0, 300, [1], ''), node(3, 300, 300, [1])]

  it('回答のない下書きを削除する。元の配列は書き換えない', () => {
    const next = removeDraft(nodes, 2)
    expect(next.map((n) => n.id)).toEqual([1, 3])
    expect(nodes).toHaveLength(3)
  })

  it('回答済みのノードは削除できない', () => {
    expect(() => removeDraft(nodes, 3)).toThrow('下書きだけ')
    expect(() => removeDraft(nodes, 1)).toThrow('下書きだけ')
  })

  it('存在しないノードは削除できない', () => {
    expect(() => removeDraft(nodes, 99)).toThrow('見つかりません')
  })
})

describe('cutWire', () => {
  const nodes = [
    node(1, 0, 0),
    node(2, 300, 0),
    node(3, 0, 300, [1, 2], ''),
    node(4, 300, 300, [1], 'x')
  ]

  it('下書きに入る線を切る。ほかの参照元は残る', () => {
    const next = cutWire(nodes, 1, 3)
    expect(next.find((n) => n.id === 3)?.parents).toEqual([2])
    expect(nodes[2].parents).toEqual([1, 2])
  })

  it('Ship の生成を再試行できるように参照元を固定する', () => {
    const draft: GraphNode = { ...nodes[2], parents: [1], shipStep: 'implementation' }
    expect(canCutWire([draft], 1, draft.id, () => false)).toBe(false)
    expect(() => cutWire([draft], 1, draft.id)).toThrow('切れません')
  })

  it('最後の線も切れる（参照元のない下書きになる）', () => {
    const once = cutWire(nodes, 1, 3)
    expect(cutWire(once, 2, 3).find((n) => n.id === 3)?.parents).toEqual([])
  })

  it('回答済みのノードに入る線は切れない', () => {
    expect(() => cutWire(nodes, 1, 4)).toThrow('切れません')
  })

  it('つながっていない線、存在しないノードは切れない', () => {
    expect(() => cutWire(nodes, 2, 4)).toThrow()
    expect(() => cutWire([node(3, 0, 0, [1], '')], 2, 3)).toThrow('つながっていません')
    expect(() => cutWire(nodes, 1, 99)).toThrow('見つかりません')
  })
})

describe('canDeleteDraft・canCutWire', () => {
  const nodes = [node(1, 0, 0), node(2, 0, 300, [1], ''), node(3, 300, 300, [1], 'x')]
  const idle = (): boolean => false

  it('生成中でない下書きだけ、削除できる', () => {
    expect(canDeleteDraft(nodes, 2, idle)).toBe(true)
    expect(canDeleteDraft(nodes, 2, (id) => id === 2)).toBe(false)
    expect(canDeleteDraft(nodes, 3, idle)).toBe(false)
    expect(canDeleteDraft(nodes, 99, idle)).toBe(false)
  })

  it('生成中でない下書きに入る線だけ、切れる', () => {
    expect(canCutWire(nodes, 1, 2, idle)).toBe(true)
    expect(canCutWire(nodes, 1, 2, (id) => id === 2)).toBe(false)
    expect(canCutWire(nodes, 1, 3, idle)).toBe(false)
    expect(canCutWire(nodes, 3, 2, idle)).toBe(false)
  })
})

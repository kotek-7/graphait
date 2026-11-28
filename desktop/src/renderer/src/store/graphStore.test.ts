import { describe, expect, it } from 'vitest'
import { createGraphStore } from './graphStore'
import type { GraphNode } from '../domain/node'
import toolLoan from '../domain/fixtures/tool-loan.json'

const demo = (): GraphNode[] => structuredClone(toolLoan) as GraphNode[]

describe('graphStore', () => {
  it('branch は回答済みのノードの子を足し、見える位置へ寄せる要求を残す', () => {
    const store = createGraphStore(demo())
    const id = store.getState().branch([4], '次の一手は？')
    const { nodes, pendingReveal } = store.getState()
    expect(nodes).toHaveLength(5)
    expect(nodes.at(-1)).toMatchObject({
      id,
      parents: [4],
      instruction: '次の一手は？',
      output: ''
    })
    expect(pendingReveal).toBe(id)
  })

  it('branch は測定済みの高さを使って、親の下に置く', () => {
    const store = createGraphStore(demo())
    store.getState().applyLayout(
      new Map([
        [1, { x: 0, y: 0 }],
        [2, { x: 0, y: 0 }],
        [3, { x: 0, y: 0 }],
        [4, { x: 0, y: 500 }]
      ])
    )
    store.getState().setHeight(4, 300)
    const id = store.getState().branch([4], 'x')
    expect(store.getState().nodes.find((n) => n.id === id)?.y).toBe(500 + 300 + 80)
  })

  it('下書きは親にできず、状態は変わらない', () => {
    const store = createGraphStore(demo())
    const draft = store.getState().branch([4], 'a')
    expect(() => store.getState().branch([draft], 'b')).toThrow()
    expect(store.getState().nodes).toHaveLength(5)
  })

  it('moveNode は指定のノードの座標だけを変える', () => {
    const store = createGraphStore(demo())
    store.getState().moveNode(2, { x: 10, y: 20 })
    const { nodes } = store.getState()
    expect(nodes.find((n) => n.id === 2)).toMatchObject({ x: 10, y: 20 })
    expect(nodes.find((n) => n.id === 3)).toMatchObject({ x: 2, y: 0 })
  })

  it('select は追加と解除を重複なく扱う', () => {
    const store = createGraphStore(demo())
    store.getState().select(1, true)
    store.getState().select(1, true)
    store.getState().select(2, true)
    expect(store.getState().selection).toEqual([1, 2])
    store.getState().select(1, false)
    expect(store.getState().selection).toEqual([2])
  })

  it('setHeight は同じ値なら状態を作り直さない', () => {
    const store = createGraphStore(demo())
    store.getState().setHeight(1, 100)
    const before = store.getState().heights
    store.getState().setHeight(1, 100)
    expect(store.getState().heights).toBe(before)
  })

  it('clearReveal で要求を消す', () => {
    const store = createGraphStore(demo())
    store.getState().branch([1], 'x')
    store.getState().clearReveal()
    expect(store.getState().pendingReveal).toBeNull()
  })
})

describe('graphStore の合流', () => {
  it('startMerge は選択ボタンを押した回答を先頭の参照元にする', () => {
    const store = createGraphStore(demo())
    store.getState().startMerge(2)
    expect(store.getState().merge).toEqual({ origin: 2, sources: [2] })
  })

  it('toggleMergeSource は選んだ順に追加し、もう一度押すと外す', () => {
    const store = createGraphStore(demo())
    store.getState().startMerge(2)
    store.getState().toggleMergeSource(4)
    store.getState().toggleMergeSource(3)
    expect(store.getState().merge?.sources).toEqual([2, 4, 3])
    store.getState().toggleMergeSource(4)
    expect(store.getState().merge?.sources).toEqual([2, 3])
  })

  it('起点の回答は参照元から外せない', () => {
    const store = createGraphStore(demo())
    store.getState().startMerge(2)
    store.getState().toggleMergeSource(2)
    expect(store.getState().merge?.sources).toEqual([2])
  })

  it('下書きは参照元に選べない', () => {
    const store = createGraphStore(demo())
    const draft = store.getState().branch([4], 'a')
    store.getState().startMerge(1)
    expect(() => store.getState().toggleMergeSource(draft)).toThrow()
    expect(() => store.getState().startMerge(draft)).toThrow()
  })

  it('選んでいない間の toggleMergeSource は何もしない', () => {
    const store = createGraphStore(demo())
    store.getState().toggleMergeSource(3)
    expect(store.getState().merge).toBeNull()
  })

  it('confirmMerge は選んだ順を親にして、入力中の指示で子を足す', () => {
    const store = createGraphStore(demo())
    store.getState().setFollowUp(2, '  二つを合わせて  ')
    store.getState().startMerge(2)
    store.getState().toggleMergeSource(3)
    const id = store.getState().confirmMerge()
    const { nodes, merge, followUps, pendingReveal } = store.getState()
    expect(nodes.find((n) => n.id === id)).toMatchObject({
      parents: [2, 3],
      instruction: '二つを合わせて',
      output: ''
    })
    expect(merge).toBeNull()
    expect(followUps[2]).toBe('')
    expect(pendingReveal).toBe(id)
  })

  it('指示が空なら、指示のない下書きができる', () => {
    const store = createGraphStore(demo())
    store.getState().startMerge(2)
    store.getState().toggleMergeSource(3)
    const id = store.getState().confirmMerge()
    expect(store.getState().nodes.find((n) => n.id === id)).toMatchObject({
      parents: [2, 3],
      instruction: '',
      output: ''
    })
  })

  it('cancelMerge は選択を捨てて、入力中の指示は残す', () => {
    const store = createGraphStore(demo())
    store.getState().setFollowUp(2, '途中の指示')
    store.getState().startMerge(2)
    store.getState().toggleMergeSource(3)
    store.getState().cancelMerge()
    expect(store.getState().merge).toBeNull()
    expect(store.getState().followUps[2]).toBe('途中の指示')
    expect(store.getState().nodes).toHaveLength(4)
  })

  it('選んでいない間の confirmMerge はエラーにする', () => {
    const store = createGraphStore(demo())
    expect(() => store.getState().confirmMerge()).toThrow('参照元を選んでいません。')
  })
})

describe('graphStore の読み込み', () => {
  it('hydrate は保存済みのノードに入れ替え、初期配置を不要にする', () => {
    const store = createGraphStore(demo())
    expect(store.getState().needsLayout).toBe(true)
    const saved = demo().slice(0, 2)
    store.getState().hydrate(saved)
    expect(store.getState().nodes).toBe(saved)
    expect(store.getState().needsLayout).toBe(false)
  })

  it('applyLayout のあとは初期配置を不要にする', () => {
    const store = createGraphStore(demo())
    store.getState().applyLayout(new Map())
    expect(store.getState().needsLayout).toBe(false)
  })
})

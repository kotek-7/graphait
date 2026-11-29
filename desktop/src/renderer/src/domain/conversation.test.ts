import { describe, expect, it } from 'vitest'
import { conversationPath, generationContext, mergedConversation } from './conversation'
import type { ChatNode, Lookup } from './node'
import branchMerge from './fixtures/branch-merge.json'

const node = (id: number, parents: number[] = [], output = `回答${id}`): ChatNode => ({
  id,
  parents,
  instruction: `指示${id}`,
  output
})

const lookupOf =
  (nodes: ChatNode[]): Lookup =>
  (id) =>
    nodes.find((n) => n.id === id)

const ids = (items: { id?: number; mention?: number }[]): (number | string)[] =>
  items.map((item) => (item.id !== undefined ? item.id : `@${item.mention}`))

describe('conversationPath', () => {
  it('根のノードは自分だけの履歴になる', () => {
    const a = node(1)
    expect(ids(conversationPath(a, lookupOf([a])))).toEqual([1])
  })

  it('親から子の順に並べる', () => {
    const [a, b, c] = [node(1), node(2, [1]), node(3, [2])]
    expect(ids(conversationPath(c, lookupOf([a, b, c])))).toEqual([1, 2, 3])
  })

  it('合流で共有する祖先は一度だけ入る', () => {
    const [a, b, c, d] = [node(1), node(2, [1]), node(3, [1]), node(4, [2, 3])]
    expect(ids(conversationPath(d, lookupOf([a, b, c, d])))).toEqual([1, 2, 3, 4])
  })

  it('親の指定順が独立した枝の順序を決める', () => {
    const [a, b, c, d] = [node(1), node(2, [1]), node(3, [1]), node(4, [3, 2])]
    expect(ids(conversationPath(d, lookupOf([a, b, c, d])))).toEqual([1, 3, 2, 4])
  })

  it('履歴に parents を含め、元のノードは書き換えない', () => {
    const [a, b] = [node(1), node(2, [1])]
    const [turn] = conversationPath(b, lookupOf([a, b])).slice(-1)
    expect(turn.parents).toEqual([1])
    expect(turn.parents).not.toBe(b.parents)
  })

  it('循環していればエラーにする', () => {
    const [a, b] = [node(1, [2]), node(2, [1])]
    expect(() => conversationPath(a, lookupOf([a, b]))).toThrow('接続が循環しています。')
  })

  it('参照先が存在しなければエラーにする', () => {
    const a = node(1, [99])
    expect(() => conversationPath(a, lookupOf([a]))).toThrow('参照先の回答が見つかりません。')
  })

  it('参照先が下書きならエラーにする', () => {
    const [a, b] = [node(1, [], ''), node(2, [1])]
    expect(() => conversationPath(b, lookupOf([a, b]))).toThrow('参照先の回答が見つかりません。')
  })
})

describe('mergedConversation', () => {
  it('複数の起点を、指定順に一つの履歴へまとめる', () => {
    const [a, b, c] = [node(1), node(2), node(3, [1])]
    expect(ids(mergedConversation([b, c], lookupOf([a, b, c])))).toEqual([2, 1, 3])
  })
})

describe('generationContext', () => {
  const [a, b] = [node(1), node(2, [1])]
  const all = [a, b]

  it('参照元が一つなら言及を足さない', () => {
    expect(ids(generationContext([b], lookupOf(all)))).toEqual([1, 2])
  })

  it('A → B の会話で B と A を指定すると、A への言及を末尾に足す', () => {
    expect(ids(generationContext([b, a], lookupOf(all)))).toEqual([1, 2, '@1'])
  })

  it('言及は参照元の指定順に並べる', () => {
    const c = node(3, [2])
    const nodes = [a, b, c]
    expect(ids(generationContext([c, a, b], lookupOf(nodes)))).toEqual([1, 2, 3, '@1', '@2'])
    expect(ids(generationContext([c, b, a], lookupOf(nodes)))).toEqual([1, 2, 3, '@2', '@1'])
  })

  it('枝の合流で共有するだけの祖先は再掲しない', () => {
    const [c, d] = [node(3, [1]), node(4, [1])]
    expect(ids(generationContext([c, d], lookupOf([a, b, c, d])))).toEqual([1, 3, 4])
  })

  it('言及は指示と回答を含む', () => {
    const [, , mention] = generationContext([b, a], lookupOf(all))
    expect(mention).toEqual({ mention: 1, instruction: '指示1', output: '回答1' })
  })
})

describe('分岐して合流するグラフ', () => {
  const nodes = branchMerge as ChatNode[]
  const lookup = lookupOf(nodes)

  it('統合ノードの履歴は、二つの枝と共通の根を一度ずつ含む', () => {
    expect(ids(conversationPath(nodes[3], lookup))).toEqual([1, 2, 3, 4])
  })

  it('すべてのノードの履歴を組み立てられる', () => {
    for (const n of nodes) expect(() => conversationPath(n, lookup)).not.toThrow()
  })
})

import { describe, expect, it, vi } from 'vitest'
import type { GraphaitApi, GenerateOutput } from '../api/types'
import { createGraphStore } from './graphStore'
import type { GraphNode } from '../domain/node'
import branchMerge from '../domain/fixtures/branch-merge.json'

const demo = (): GraphNode[] => structuredClone(branchMerge) as GraphNode[]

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

// 呼び出し口を差し替えて、生成の流れを確かめる。
function controllableApi(): {
  api: GraphaitApi
  generate: ReturnType<typeof vi.fn>
  resolve: (output: string) => void
  reject: (message: string) => void
} {
  let settle: ReturnType<typeof Promise.withResolvers<GenerateOutput>> | undefined
  const generate = vi.fn(() => {
    settle = Promise.withResolvers<GenerateOutput>()
    return settle.promise
  })
  return {
    api: { generate, createArtifact: async () => ({ output: '' }) },
    generate,
    resolve: (output) =>
      settle?.resolve({ output, checkpoint: { agent: 'codex', threadId: 'test', turnId: 'turn' } }),
    reject: (message) => settle?.reject(new Error(message))
  }
}

const settled = (): Promise<void> => new Promise((done) => setTimeout(done, 0))

describe('graphStore の生成', () => {
  it('generate は親の履歴を添えて呼び出し、返った回答をノードへ入れる', async () => {
    const fake = controllableApi()
    const store = createGraphStore(demo(), fake.api)
    const id = store.getState().branch([4], '次は？')
    const done = store.getState().generate(id)
    expect(store.getState().pending).toEqual([id])
    expect(fake.generate).toHaveBeenCalledOnce()
    const input = fake.generate.mock.calls[0][0]
    expect(input.instruction).toBe('次は？')
    expect(input.context.map((item: { id?: number }) => item.id)).toEqual([1, 2, 3, 4])
    fake.resolve('回答が届いた')
    await done
    expect(store.getState().nodes.find((n) => n.id === id)?.output).toBe('回答が届いた')
    expect(store.getState().pending).toEqual([])
  })

  it('生成中のノードにもう一度頼んでも、呼び出しは増えない', async () => {
    const fake = controllableApi()
    const store = createGraphStore(demo(), fake.api)
    const id = store.getState().branch([4], 'x')
    void store.getState().generate(id)
    await store.getState().generate(id)
    expect(fake.generate).toHaveBeenCalledOnce()
  })

  it('回答済みのノードには何もしない', async () => {
    const fake = controllableApi()
    const store = createGraphStore(demo(), fake.api)
    await store.getState().generate(4)
    expect(fake.generate).not.toHaveBeenCalled()
  })

  it('失敗したら message を残し、下書きのまま待機を終える', async () => {
    const fake = controllableApi()
    const store = createGraphStore(demo(), fake.api)
    const id = store.getState().branch([4], 'x')
    const done = store.getState().generate(id)
    fake.reject('サーバーに接続できませんでした。')
    await done
    const state = store.getState()
    expect(state.errors[id]).toBe('サーバーに接続できませんでした。')
    expect(state.nodes.find((n) => n.id === id)?.output).toBe('')
    expect(state.pending).toEqual([])
  })

  it('もう一度生成を始めると、前のエラーを消す', async () => {
    const fake = controllableApi()
    const store = createGraphStore(demo(), fake.api)
    const id = store.getState().branch([4], 'x')
    const first = store.getState().generate(id)
    fake.reject('失敗')
    await first
    const second = store.getState().generate(id)
    expect(store.getState().errors[id]).toBeUndefined()
    fake.resolve('今度は届いた')
    await second
    expect(store.getState().nodes.find((n) => n.id === id)?.output).toBe('今度は届いた')
  })

  it('参照先が見つからないときは、呼び出さずにエラーにする', async () => {
    const fake = controllableApi()
    const store = createGraphStore(
      [{ id: 1, parents: [9], instruction: 'x', output: '', x: 0, y: 0 }],
      fake.api
    )
    await store.getState().generate(1)
    expect(fake.generate).not.toHaveBeenCalled()
    expect(store.getState().errors[1]).toBe('参照先の回答が見つかりません。')
  })

  it('send は子を足して、そのまま生成を始める', async () => {
    const fake = controllableApi()
    const store = createGraphStore(demo(), fake.api)
    const id = store.getState().send([4], '続けて')
    expect(store.getState().nodes.find((n) => n.id === id)?.parents).toEqual([4])
    expect(store.getState().pending).toEqual([id])
    fake.resolve('回答')
    await settled()
    expect(store.getState().nodes.find((n) => n.id === id)?.output).toBe('回答')
  })

  it('合流は、指示があれば生成を始め、空なら下書きのままにする', async () => {
    const fake = controllableApi()
    const store = createGraphStore(demo(), fake.api)
    store.getState().startMerge(2)
    store.getState().toggleMergeSource(3)
    store.getState().confirmMerge()
    expect(fake.generate).not.toHaveBeenCalled()

    store.getState().setFollowUp(2, '合わせて')
    store.getState().startMerge(2)
    store.getState().toggleMergeSource(3)
    const id = store.getState().confirmMerge()
    expect(fake.generate).toHaveBeenCalledOnce()
    expect(store.getState().pending).toEqual([id])
  })

  it('submitDraft は入力中の指示を下書きに確定して、生成を始める', async () => {
    const fake = controllableApi()
    const store = createGraphStore(demo(), fake.api)
    const id = store.getState().branch([4], '')
    store.getState().setDraftText(id, '  書き直した指示  ')
    store.getState().submitDraft(id)
    expect(store.getState().nodes.find((n) => n.id === id)?.instruction).toBe('書き直した指示')
    expect(store.getState().pending).toContain(id)
    expect(fake.generate.mock.calls[0][0].instruction).toBe('書き直した指示')
  })

  it('指示が空の下書きは送れない。回答済みのノードの指示は変えられない', () => {
    const fake = controllableApi()
    const store = createGraphStore(demo(), fake.api)
    const id = store.getState().branch([4], '')
    store.getState().submitDraft(id)
    store.getState().setDraftText(4, '書き換えたい')
    store.getState().submitDraft(4)
    expect(fake.generate).not.toHaveBeenCalled()
    expect(store.getState().nodes.find((n) => n.id === 4)?.instruction).not.toBe('書き換えたい')
  })
})

describe('graphStore の表示状態', () => {
  it('trace と enlarge は対象を入れ替え、null で解除する', () => {
    const store = createGraphStore(demo())
    store.getState().trace(4)
    store.getState().enlarge(2)
    expect(store.getState().traced).toBe(4)
    expect(store.getState().enlarged).toBe(2)
    store.getState().trace(null)
    store.getState().enlarge(null)
    expect(store.getState().traced).toBeNull()
    expect(store.getState().enlarged).toBeNull()
  })

  it('表示状態は nodes を変えない（保存の対象にならない）', () => {
    const store = createGraphStore(demo())
    const before = store.getState().nodes
    store.getState().trace(1)
    store.getState().enlarge(1)
    expect(store.getState().nodes).toBe(before)
  })
})

describe('graphStore のキー操作用の選択', () => {
  it('focusNode は選択を置き換え、見える位置へ寄せる要求を残す', () => {
    const store = createGraphStore(demo())
    store.getState().select(1, true)
    store.getState().focusNode(3)
    expect(store.getState().selection).toEqual([3])
    expect(store.getState().pendingReveal).toBe(3)
  })

  it('存在しないノードへの focusNode は、何もしない', () => {
    const store = createGraphStore(demo())
    store.getState().select(1, true)
    store.getState().focusNode(99)
    expect(store.getState().selection).toEqual([1])
    expect(store.getState().pendingReveal).toBeNull()
  })

  it('clearSelection は選択を空にする。空なら状態を作り直さない', () => {
    const store = createGraphStore(demo())
    store.getState().select(1, true)
    store.getState().clearSelection()
    expect(store.getState().selection).toEqual([])
    const before = store.getState().selection
    store.getState().clearSelection()
    expect(store.getState().selection).toBe(before)
  })
})

it('合流ノードの設計文書は対象を含む履歴から一度だけ作る', async () => {
  const nodes = demo()
  delete nodes[3].artifact
  const createArtifact = vi.fn(async () => ({ output: '# 設計' }))
  const store = createGraphStore(nodes, { generate: vi.fn(), createArtifact })
  const first = store.getState().generateDocument(4)
  await store.getState().generateDocument(4)
  await first
  await store.getState().generateDocument(4)
  expect(createArtifact).toHaveBeenCalledTimes(1)
  expect(createArtifact).toHaveBeenCalledWith(
    {
      targetId: 4,
      sourceIds: [4],
      context: nodes.map(({ id, parents, instruction, output }) => ({
        id,
        parents,
        instruction,
        output
      }))
    },
    expect.any(Function)
  )
  expect(store.getState().nodes[3].artifact?.markdown).toBe('# 設計')
})

it('旧形式の再開地点を復元し、親の順序と省略前の履歴を生成実装に渡す', async () => {
  const nodes = demo()
  const parent = { threadId: 'origin', turnId: 'two' }
  const other = { threadId: 'other', turnId: 'three' }
  nodes[1].codex = parent
  nodes[2].codex = other
  const checkpoint = { agent: 'codex' as const, threadId: 'new', turnId: 'child' }
  const generate = vi
    .fn<GraphaitApi['generate']>()
    .mockResolvedValue({ output: '回答', checkpoint })
  const store = createGraphStore(nodes, { generate, createArtifact: vi.fn() })
  const linear = store.getState().branch([2], '続き')
  await store.getState().generate(linear)
  expect(generate.mock.lastCall![0].sourceIds).toEqual([2])
  expect(generate.mock.lastCall![0].context).toHaveLength(2)
  expect(store.getState().nodes.at(-1)?.checkpoint).toEqual(checkpoint)
  const merge = store.getState().branch([2, 3, 1], 'まとめ')
  await store.getState().generate(merge)
  const { context } = generate.mock.lastCall![0]
  expect(context).toEqual([
    expect.objectContaining({ id: 1 }),
    expect.objectContaining({ id: 2, checkpoint: { agent: 'codex', ...parent } }),
    expect.objectContaining({ id: 3, checkpoint: { agent: 'codex', ...other } }),
    { mention: 1, instruction: nodes[0].instruction, output: nodes[0].output }
  ])
})

it('並行生成中の回答と文書をノードから分離し、失敗と完了でプレビューを破棄する', async () => {
  const nodes = demo()
  delete nodes[3].artifact
  const answer = Promise.withResolvers<GenerateOutput>()
  const document = Promise.withResolvers<{ output: string }>()
  const store = createGraphStore(nodes, {
    generate: (_input, preview) => {
      preview?.('生成中')
      return answer.promise
    },
    createArtifact: (_input, preview) => {
      preview?.('# 途中')
      return document.promise
    }
  })
  const id = store.getState().branch([4], '続き')
  const before = store.getState().nodes
  const pending = store.getState().generate(id)
  const writing = store.getState().generateDocument(4)
  expect(store.getState().nodes).toBe(before)
  expect(store.getState().answerPreviews).toEqual({ [id]: '生成中' })
  expect(store.getState().documentPreviews).toEqual({ 4: '# 途中' })
  answer.reject(new Error('中断'))
  await pending
  expect(store.getState().answerPreviews).toEqual({})
  expect(store.getState().nodes.at(-1)?.output).toBe('')
  expect(store.getState().documentPreviews[4]).toBe('# 途中')
  document.resolve({ output: '# 完成' })
  await writing
  expect(store.getState().documentPreviews).toEqual({})
  expect(store.getState().nodes[3].artifact?.markdown).toBe('# 完成')
})

it('取り込んだファイルをドロップ位置に置き、サムネイルを含めず次の指示に渡す', async () => {
  const generate = vi.fn<GraphaitApi['generate']>().mockResolvedValue({
    output: '回答',
    checkpoint: { agent: 'codex', threadId: 'thread', turnId: 'turn' }
  })
  const store = createGraphStore([], { generate, createArtifact: vi.fn() })
  const file = {
    name: 'notes.txt',
    path: '/attachments/file-1/notes.txt',
    size: 4,
    text: 'memo',
    preview: 'preview'
  }
  store.getState().addFile(file, { x: -20, y: 100 })
  expect(store.getState().nodes[0]).toMatchObject({ id: 1, x: -20, y: 100, parents: [], file })
  const child = store.getState().branch([1], '要約して')
  await store.getState().generate(child)
  const [turn] = generate.mock.calls[0][0].context
  expect(turn).toMatchObject({ id: 1, source: 'file' })
  expect(JSON.parse(turn.output)).toEqual({ file: 'notes.txt', path: file.path, text: 'memo' })
})

describe('graphStore の丸（出力ソケット）からのドラッグ', () => {
  it('空白に落とすと、その位置に、新しい下書きの子ができる', () => {
    const store = createGraphStore(demo())
    const result = store.getState().dropWire(4, null, { x: 123, y: 456 })
    expect(result?.kind).toBe('new')
    expect(store.getState().nodes.find((n) => n.id === result?.id)).toMatchObject({
      parents: [4],
      instruction: '',
      output: '',
      x: 123,
      y: 456
    })
    expect(store.getState().pendingReveal).toBe(result?.id)
  })

  it('別の回答に落とすと、二つを参照元にした下書きができる（合流）', () => {
    const store = createGraphStore(demo())
    const result = store.getState().dropWire(2, 3, { x: 0, y: 0 })
    expect(result?.kind).toBe('merge')
    expect(store.getState().nodes.find((n) => n.id === result?.id)?.parents).toEqual([2, 3])
  })

  it('下書きに落とすと、その下書きの参照元に加わる。ノードは増えない', () => {
    const store = createGraphStore(demo())
    const draft = store.getState().branch([1], '')
    const count = store.getState().nodes.length
    const result = store.getState().dropWire(4, draft, { x: 0, y: 0 })
    expect(result).toEqual({ kind: 'connect', id: draft })
    expect(store.getState().nodes).toHaveLength(count)
    expect(store.getState().nodes.find((n) => n.id === draft)?.parents).toEqual([1, 4])
  })

  it('落とせない場所では、何も変わらず null を返す', () => {
    const store = createGraphStore(demo())
    const before = store.getState().nodes
    expect(store.getState().dropWire(4, 4, { x: 0, y: 0 })).toBeNull()
    expect(store.getState().nodes).toBe(before)
  })

  it('生成中の下書きには落とせない', () => {
    const store = createGraphStore(demo(), {
      generate: () => new Promise(() => {}),
      createArtifact: async () => ({ output: '' })
    })
    const draft = store.getState().send([1], '質問')
    expect(store.getState().pending).toContain(draft)
    expect(store.getState().dropWire(4, draft, { x: 0, y: 0 })).toBeNull()
  })
})

it('Ship from a conversation creates a fresh design even with an attached document; Ship from a document reuses it', async () => {
  const nodes = demo()
  const ship = vi.fn(async (id: number): Promise<GraphNode> => ({
    ...nodes[3],
    id,
    output: '固定された結果'
  }))
  const store = createGraphStore(nodes, { generate: vi.fn(), createArtifact: vi.fn(), ship })
  store.getState().ship(4)
  await vi.waitFor(() => expect(store.getState().nodes.at(-1)?.output).toBe('固定された結果'))
  expect(
    store
      .getState()
      .nodes.slice(4)
      .map((n) => [n.id, n.shipStep, n.parents])
  ).toEqual([
    [5, 'design', [4]],
    [6, 'implementation', [5]]
  ])
  store.getState().ship(4, true)
  expect(store.getState().nodes.at(-1)).toMatchObject({
    id: 7,
    shipStep: 'implementation',
    parents: [4],
    fromDocument: true
  })
  expect(store.getState().nodes[3].artifact).toEqual(nodes[3].artifact)
})

describe('graphStore の下書きの削除', () => {
  it('回答のない下書きを削除し、選択・入力中の指示・エラーも片づける', () => {
    const store = createGraphStore(demo())
    const draft = store.getState().branch([4], '')
    store.getState().select(draft, true)
    store.getState().setFollowUp(draft, '入力中')
    const removed = store.getState().deleteDrafts([draft])
    expect(removed).toEqual([draft])
    expect(store.getState().nodes.some((n) => n.id === draft)).toBe(false)
    expect(store.getState().selection).toEqual([])
    expect(store.getState().followUps[draft]).toBeUndefined()
  })

  it('回答済みのノードは削除しない。同時に選んだ下書きだけを削除する', () => {
    const store = createGraphStore(demo())
    const draft = store.getState().branch([4], '')
    const removed = store.getState().deleteDrafts([2, draft])
    expect(removed).toEqual([draft])
    expect(store.getState().nodes.some((n) => n.id === 2)).toBe(true)
  })

  it('削除できるものがなければ、状態を作り直さない', () => {
    const store = createGraphStore(demo())
    const before = store.getState().nodes
    expect(store.getState().deleteDrafts([1, 2, 99])).toEqual([])
    expect(store.getState().nodes).toBe(before)
  })

  it('生成中の下書きは削除しない', () => {
    const store = createGraphStore(demo(), {
      generate: () => new Promise(() => {}),
      createArtifact: async () => ({ output: '' })
    })
    const draft = store.getState().send([4], '質問')
    expect(store.getState().deleteDrafts([draft])).toEqual([])
    expect(store.getState().nodes.some((n) => n.id === draft)).toBe(true)
  })
})

describe('graphStore のつなぎ（線）を切る', () => {
  const withDraft = (): { store: ReturnType<typeof createGraphStore>; draft: number } => {
    const store = createGraphStore(demo())
    const draft = store.getState().dropWire(4, null, { x: 0, y: 0 })!.id
    store.getState().connect(2, draft)
    return { store, draft }
  }

  it('下書きに入る線を切り、選択を外す', () => {
    const { store, draft } = withDraft()
    store.getState().selectEdge({ source: 2, target: draft })
    store.getState().cutWire(2, draft)
    expect(store.getState().nodes.find((n) => n.id === draft)?.parents).toEqual([4])
    expect(store.getState().selectedEdge).toBeNull()
  })

  it('回答済みのノードに入る線は、選べず、切れない', () => {
    const store = createGraphStore(demo())
    store.getState().selectEdge({ source: 2, target: 4 })
    expect(store.getState().selectedEdge).toBeNull()
    const before = store.getState().nodes
    store.getState().cutWire(2, 4)
    expect(store.getState().nodes).toBe(before)
  })

  it('線を選ぶとノードの選択が外れ、ノードを選ぶと線の選択が外れる', () => {
    const { store, draft } = withDraft()
    store.getState().select(1, true)
    store.getState().selectEdge({ source: 4, target: draft })
    expect(store.getState().selection).toEqual([])
    expect(store.getState().selectedEdge).toEqual({ source: 4, target: draft })
    store.getState().select(1, true)
    expect(store.getState().selectedEdge).toBeNull()
  })

  it('clearSelection と focusNode は、線の選択も外す', () => {
    const { store, draft } = withDraft()
    store.getState().selectEdge({ source: 4, target: draft })
    store.getState().clearSelection()
    expect(store.getState().selectedEdge).toBeNull()
    store.getState().selectEdge({ source: 4, target: draft })
    store.getState().focusNode(1)
    expect(store.getState().selectedEdge).toBeNull()
  })

  it('生成中の下書きに入る線は、選べない', () => {
    const store = createGraphStore(demo(), {
      generate: () => new Promise(() => {}),
      createArtifact: async () => ({ output: '' })
    })
    const draft = store.getState().send([4], '質問')
    store.getState().selectEdge({ source: 4, target: draft })
    expect(store.getState().selectedEdge).toBeNull()
  })
})

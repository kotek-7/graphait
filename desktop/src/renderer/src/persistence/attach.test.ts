import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest'
import branchMerge from '../domain/fixtures/branch-merge.json'
import type { GraphNode } from '../domain/node'
import { createGraphStore } from '../store/graphStore'
import { attachPersistence } from './attach'
import { createMemoryRepository, type MemoryRepository } from './memoryRepository'
import { createWriteQueue } from './writeQueue'

const demo = (): GraphNode[] => structuredClone(branchMerge) as GraphNode[]
const tick = async (ms = 0): Promise<void> => {
  await vi.advanceTimersByTimeAsync(ms)
}

function setup(): {
  store: ReturnType<typeof createGraphStore>
  repository: MemoryRepository
  apply: MockInstance<MemoryRepository['apply']>
} {
  const store = createGraphStore(demo())
  const repository = createMemoryRepository(demo())
  const apply = vi.spyOn(repository, 'apply')
  const queue = createWriteQueue(repository, { debounceMs: 300 })
  attachPersistence(store, queue)
  return { store, repository, apply }
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('attachPersistence', () => {
  it('分岐で足したノードは、すぐ保存先へ届く', async () => {
    const { store, repository } = setup()
    const id = store.getState().branch([4], '次の一手は？')
    await tick()
    expect(repository.snapshot().find((n) => n.id === id)).toMatchObject({
      parents: [4],
      instruction: '次の一手は？'
    })
  })

  it('合流で足したノードも、選んだ順の参照元ごと届く', async () => {
    const { store, repository } = setup()
    store.getState().startMerge(2)
    store.getState().toggleMergeSource(3)
    const id = store.getState().confirmMerge()
    await tick()
    expect(repository.snapshot().find((n) => n.id === id)?.parents).toEqual([2, 3])
  })

  it('ドラッグの連続した座標は一回にまとまり、最後の位置が届く', async () => {
    const { store, repository, apply } = setup()
    for (let x = 1; x <= 30; x++) {
      store.getState().moveNode(2, { x, y: x * 2 })
      await tick(16)
    }
    expect(apply).not.toHaveBeenCalled()
    await tick(300)
    expect(apply).toHaveBeenCalledTimes(1)
    expect(repository.snapshot().find((n) => n.id === 2)).toMatchObject({ x: 30, y: 60 })
  })

  it('実測の高さ・選択・入力中の指示は保存しない', async () => {
    const { store, apply } = setup()
    store.getState().setHeight(1, 300)
    store.getState().select(1, true)
    store.getState().setFollowUp(1, '入力中')
    store.getState().startMerge(1)
    await tick(1000)
    expect(apply).not.toHaveBeenCalled()
  })

  it('解除すると、以降の変更は保存しない', async () => {
    const store = createGraphStore(demo())
    const repository = createMemoryRepository(demo())
    const apply = vi.spyOn(repository, 'apply')
    const detach = attachPersistence(store, createWriteQueue(repository))
    detach()
    store.getState().branch([4], 'x')
    await tick(1000)
    expect(apply).not.toHaveBeenCalled()
  })

  it('削除した下書きと、切ったつなぎは、保存先へ届く', async () => {
    const { store, repository } = setup()
    const draft = store.getState().dropWire(4, null, { x: 0, y: 0 })!.id
    store.getState().connect(2, draft)
    await tick()
    expect(repository.snapshot().find((n) => n.id === draft)?.parents).toEqual([4, 2])

    store.getState().cutWire(4, draft)
    await tick()
    expect(repository.snapshot().find((n) => n.id === draft)?.parents).toEqual([2])

    store.getState().deleteDrafts([draft])
    await tick()
    expect(repository.snapshot().some((n) => n.id === draft)).toBe(false)
  })
})

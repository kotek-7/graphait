import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { GraphNode } from '../domain/node'
import type { Change, GraphRepository } from './repository'
import { createWriteQueue } from './writeQueue'

const node = (id: number, patch: Partial<GraphNode> = {}): GraphNode => ({
  id,
  parents: [],
  instruction: `指示${id}`,
  output: `回答${id}`,
  x: 0,
  y: 0,
  ...patch
})

// 呼び出しを記録し、失敗や保留を差し込める保存先。
interface FakeRepository {
  repository: GraphRepository
  calls: Change[][]
  hold: (value: boolean) => void
  release: () => void
  failNext: (count: number) => void
}

function fakeRepository(failures = 0): FakeRepository {
  let remaining = failures
  let holding = false
  const calls: Change[][] = []
  const gates: (() => void)[] = []
  const repository: GraphRepository = {
    load: async () => null,
    apply: async (changes) => {
      calls.push(changes)
      if (holding) await new Promise<void>((resolve) => gates.push(resolve))
      if (remaining > 0) {
        remaining -= 1
        throw new Error('保存先に届きません')
      }
    }
  }
  return {
    repository,
    calls,
    hold: (value) => {
      holding = value
    },
    release: () => gates.splice(0).forEach((open) => open()),
    failNext: (count) => {
      remaining = count
    }
  }
}

const tick = async (ms = 0): Promise<void> => {
  await vi.advanceTimersByTimeAsync(ms)
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('writeQueue', () => {
  it('追加はすぐに書き、同じ瞬間の変更は一回にまとめる', async () => {
    const fake = fakeRepository()
    const queue = createWriteQueue(fake.repository)
    queue.enqueue({ type: 'upsert-node', node: node(1) })
    queue.enqueue({ type: 'upsert-node', node: node(2) })
    await tick()
    expect(fake.calls).toHaveLength(1)
    expect(fake.calls[0]).toHaveLength(2)
    expect(queue.status()).toBe('idle')
  })

  it('座標の変更は、最後の変更から待ってから最新の座標だけ書く', async () => {
    const fake = fakeRepository()
    const queue = createWriteQueue(fake.repository, { debounceMs: 300 })
    for (const x of [1, 2, 3]) {
      queue.enqueue({ type: 'move-nodes', positions: [{ id: 1, x, y: 0 }] })
      await tick(100)
    }
    expect(fake.calls).toHaveLength(0)
    await tick(300)
    expect(fake.calls).toEqual([[{ type: 'move-nodes', positions: [{ id: 1, x: 3, y: 0 }] }]])
  })

  it('追加と、その後の座標の変更は、座標を反映した追加の一つにまとめる', async () => {
    const fake = fakeRepository()
    const queue = createWriteQueue(fake.repository)
    queue.enqueue({ type: 'upsert-node', node: node(1) })
    queue.enqueue({ type: 'move-nodes', positions: [{ id: 1, x: 8, y: 9 }] })
    await tick()
    expect(fake.calls).toEqual([[{ type: 'upsert-node', node: node(1, { x: 8, y: 9 }) }]])
  })

  it('消すと、溜まっている追加と座標の変更は捨てる', async () => {
    const fake = fakeRepository()
    const queue = createWriteQueue(fake.repository)
    queue.enqueue({ type: 'upsert-node', node: node(1) })
    queue.enqueue({ type: 'move-nodes', positions: [{ id: 2, x: 1, y: 1 }] })
    queue.enqueue({ type: 'remove-nodes', ids: [1, 2] })
    await tick()
    expect(fake.calls).toEqual([[{ type: 'remove-nodes', ids: [1, 2] }]])
  })

  it('書き込み中の変更は待たせ、前の書き込みが終わってから順に書く', async () => {
    const fake = fakeRepository()
    const queue = createWriteQueue(fake.repository)
    fake.hold(true)
    queue.enqueue({ type: 'upsert-node', node: node(1) })
    await tick()
    queue.enqueue({ type: 'upsert-node', node: node(2) })
    await tick()
    expect(fake.calls).toHaveLength(1)
    fake.hold(false)
    fake.release()
    await tick()
    expect(fake.calls).toHaveLength(2)
    expect(fake.calls[1]).toEqual([{ type: 'upsert-node', node: node(2) }])
    expect(queue.status()).toBe('idle')
  })

  it('失敗したら待ち時間を倍にして再試行し、成功すれば静かに戻る', async () => {
    const fake = fakeRepository(2)
    const queue = createWriteQueue(fake.repository, { retryDelayMs: 500 })
    queue.enqueue({ type: 'upsert-node', node: node(1) })
    await tick()
    expect(fake.calls).toHaveLength(1)
    expect(queue.status()).toBe('saving')
    await tick(500)
    expect(fake.calls).toHaveLength(2)
    await tick(1000)
    expect(fake.calls).toHaveLength(3)
    expect(queue.status()).toBe('idle')
  })

  it('再試行を使い切ると error で止まり、変更は残して retry で書き直せる', async () => {
    const fake = fakeRepository(100)
    const queue = createWriteQueue(fake.repository, { maxRetries: 2, retryDelayMs: 10 })
    queue.enqueue({ type: 'upsert-node', node: node(1) })
    await tick()
    await tick(10)
    await tick(20)
    expect(queue.status()).toBe('error')
    const attempts = fake.calls.length
    await tick(10_000)
    expect(fake.calls).toHaveLength(attempts)

    fake.failNext(0)
    queue.retry()
    await tick()
    expect(queue.status()).toBe('idle')
    expect(fake.calls.at(-1)).toEqual([{ type: 'upsert-node', node: node(1) }])
  })

  it('失敗している間に積まれた新しい変更を、失敗した古い変更より優先する', async () => {
    const fake = fakeRepository(1)
    const queue = createWriteQueue(fake.repository)
    queue.enqueue({ type: 'upsert-node', node: node(1, { instruction: '古い' }) })
    await tick()
    queue.enqueue({ type: 'upsert-node', node: node(1, { instruction: '新しい' }) })
    await tick()
    expect(fake.calls).toHaveLength(2)
    expect(fake.calls[1]).toEqual([
      { type: 'upsert-node', node: node(1, { instruction: '新しい' }) }
    ])
  })

  it('error のあとに新しい変更が来たら、もう一度書こうとする', async () => {
    const fake = fakeRepository(100)
    const queue = createWriteQueue(fake.repository, { maxRetries: 0 })
    queue.enqueue({ type: 'upsert-node', node: node(1) })
    await tick()
    expect(queue.status()).toBe('error')
    fake.failNext(0)
    queue.enqueue({ type: 'upsert-node', node: node(2) })
    await tick()
    expect(queue.status()).toBe('idle')
    expect(fake.calls.at(-1)).toHaveLength(2)
  })

  it('flush は座標の待ち時間を待たずに書き、終わってから戻る', async () => {
    const fake = fakeRepository()
    const queue = createWriteQueue(fake.repository, { debounceMs: 300 })
    queue.enqueue({ type: 'move-nodes', positions: [{ id: 1, x: 4, y: 4 }] })
    const done = queue.flush()
    await tick()
    await done
    expect(fake.calls).toHaveLength(1)
  })

  it('溜まっていなければ flush はすぐ戻る', async () => {
    const queue = createWriteQueue(fakeRepository().repository)
    await expect(queue.flush()).resolves.toBeUndefined()
  })

  it('状態の変化を購読者へ知らせ、解除できる', async () => {
    const queue = createWriteQueue(fakeRepository().repository)
    const seen: string[] = []
    const unsubscribe = queue.subscribe(() => seen.push(queue.status()))
    queue.enqueue({ type: 'upsert-node', node: node(1) })
    await tick()
    expect(seen).toEqual(['saving', 'idle'])
    unsubscribe()
    queue.enqueue({ type: 'upsert-node', node: node(2) })
    await tick()
    expect(seen).toHaveLength(2)
  })
})

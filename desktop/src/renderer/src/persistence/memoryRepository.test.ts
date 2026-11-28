import { describe, expect, it } from 'vitest'
import type { GraphNode } from '../domain/node'
import { createMemoryRepository } from './memoryRepository'

const node = (id: number): GraphNode => ({
  id,
  parents: [],
  instruction: `指示${id}`,
  output: `回答${id}`,
  x: 0,
  y: 0
})

describe('createMemoryRepository', () => {
  it('何も保存していなければ load は null', async () => {
    expect(await createMemoryRepository().load()).toBeNull()
  })

  it('upsert・move・remove を順に適用する', async () => {
    const repository = createMemoryRepository()
    await repository.apply([
      { type: 'upsert-node', node: node(1) },
      { type: 'upsert-node', node: node(2) }
    ])
    await repository.apply([
      { type: 'move-nodes', positions: [{ id: 2, x: 7, y: 8 }] },
      { type: 'remove-nodes', ids: [1] }
    ])
    expect(await repository.load()).toEqual([{ ...node(2), x: 7, y: 8 }])
  })

  it('存在しないノードの move は無視する', async () => {
    const repository = createMemoryRepository([node(1)])
    await repository.apply([{ type: 'move-nodes', positions: [{ id: 9, x: 1, y: 1 }] }])
    expect(repository.snapshot()).toEqual([node(1)])
  })
})

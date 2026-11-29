import { afterEach, expect, it, vi } from 'vitest'
import { openSpace } from './index'
import { createMemoryRepository } from './memoryRepository'
import type { Change } from './repository'
import type { SpaceGenerationApi } from '../../../preload/spaces'
import type { GenerateOutput } from '../api/types'

afterEach(() => vi.unstubAllGlobals())

it.each(['success', 'error'])('別の Space の入力中に生成が完了する (%s)', async (outcome) => {
  const root = { id: 1, parents: [], instruction: 'A', output: '', x: 0, y: 0 }
  const a = createMemoryRepository([root])
  const b = createMemoryRepository([{ ...root, instruction: '' }])
  const repositories = new Map([
    ['a', a],
    ['b', b]
  ])
  const response = Promise.withResolvers<GenerateOutput>()
  const generate = vi.fn<SpaceGenerationApi['generate']>(() => response.promise)
  vi.stubGlobal('window', {
    spaces: {
      load: async (id: string) => ({
        nodes: await repositories.get(id)!.load(),
        needsLayout: false
      }),
      apply: (id: string, changes: Change[]) => repositories.get(id)!.apply(changes)
    },
    api: { generate }
  })
  const first = await openSpace('a')
  const pending = first.store.getState().generate(1)
  const second = await openSpace('b')
  second.store.getState().setDraftText(1, 'B の下書き')
  await vi.waitFor(() => expect(generate).toHaveBeenCalledOnce())
  const [space, input, preview] = generate.mock.calls[0]
  expect(space).toBe('a')
  expect(input.instruction).toBe('A')
  preview!('生成途中')
  expect(first.store.getState().answerPreviews[1]).toBe('生成途中')
  expect(second.store.getState().answerPreviews).toEqual({})
  expect(a.snapshot()[0].output).toBe('')
  if (outcome === 'success')
    response.resolve({
      output: 'A の回答',
      checkpoint: { agent: 'codex', threadId: 't', turnId: 'u' }
    })
  else response.reject(new Error('A の失敗'))
  await pending
  await Promise.all([first.queue.flush(), second.queue.flush()])
  expect(first.store.getState().answerPreviews).toEqual({})
  expect(b.snapshot()[0]).toMatchObject({ instruction: 'B の下書き', output: '' })
  expect(second.store.getState().errors).toEqual({})
  if (outcome === 'success') expect(first.store.getState().nodes[0].output).toBe('A の回答')
  else expect(first.store.getState().errors[1]).toBe('A の失敗')
})

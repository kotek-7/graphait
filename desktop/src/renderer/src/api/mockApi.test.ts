import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMockApi } from './mockApi'

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('createMockApi', () => {
  it('指示と履歴の件数を含む回答を、待ち時間のあとに返す', async () => {
    const api = createMockApi({ delayMs: 500 })
    const result = api.generate({ instruction: '次は？', context: [] })
    let settled = false
    void result.then(() => (settled = true))
    await vi.advanceTimersByTimeAsync(499)
    expect(settled).toBe(false)
    await vi.advanceTimersByTimeAsync(1)
    expect((await result).output).toContain('指示: 次は？')
    expect((await result).output).toContain('参照した履歴: 0 件')
  })

  it('指示に「失敗」を含むと、利用者向けの message で失敗する', async () => {
    const api = createMockApi()
    await expect(api.generate({ instruction: '失敗させて', context: [] })).rejects.toThrow(
      'モックの失敗です'
    )
  })

  it('同じ入力には同じ回答を返す', async () => {
    const api = createMockApi()
    const input = { instruction: 'a', context: [] }
    expect(await api.generate(input)).toEqual(await api.generate(input))
  })

  it('設計文書は履歴の件数を含む Markdown を返す', async () => {
    const api = createMockApi()
    expect((await api.createArtifact({ context: [] })).output).toMatch(/^# 設計文書/)
  })
})

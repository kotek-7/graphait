import { afterEach, describe, expect, it, vi } from 'vitest'
import { createHttpApi } from './httpApi'

function stubFetch(
  response: Partial<Response> & { json: () => Promise<unknown> }
): ReturnType<typeof vi.fn> {
  const fetchMock = vi.fn().mockResolvedValue(response)
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

afterEach(() => vi.unstubAllGlobals())

describe('createHttpApi', () => {
  it('generate は /generate に JSON を POST して、output を返す', async () => {
    const fetchMock = stubFetch({ ok: true, json: async () => ({ output: '回答' }) })
    const api = createHttpApi('http://localhost:4371')
    const input = { instruction: '指示', context: [] }
    expect(await api.generate(input)).toEqual({ output: '回答' })
    expect(fetchMock).toHaveBeenCalledWith('http://localhost:4371/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input)
    })
  })

  it('createArtifact は /artifact を呼ぶ', async () => {
    const fetchMock = stubFetch({ ok: true, json: async () => ({ output: '# 文書' }) })
    await createHttpApi().createArtifact({ context: [] })
    expect(fetchMock.mock.calls[0][0]).toBe('/artifact')
  })

  it('サーバーが返したエラーの message をそのまま使う', async () => {
    stubFetch({ ok: false, json: async () => ({ error: '指示を読み取れませんでした。' }) })
    await expect(createHttpApi().generate({ instruction: 'x', context: [] })).rejects.toThrow(
      '指示を読み取れませんでした。'
    )
  })

  it('接続できないときは、定型文にする', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    await expect(createHttpApi().generate({ instruction: 'x', context: [] })).rejects.toThrow(
      'サーバーに接続できませんでした。'
    )
  })

  it('返事が JSON でないときも、定型文にする', async () => {
    stubFetch({
      ok: true,
      json: async () => {
        throw new SyntaxError('Unexpected token')
      }
    })
    await expect(createHttpApi().generate({ instruction: 'x', context: [] })).rejects.toThrow(
      'サーバーに接続できませんでした。'
    )
  })

  it('output が空のときは、取得できなかったことにする', async () => {
    stubFetch({ ok: true, json: async () => ({ output: '' }) })
    await expect(createHttpApi().generate({ instruction: 'x', context: [] })).rejects.toThrow(
      '回答を取得できませんでした。'
    )
  })
})

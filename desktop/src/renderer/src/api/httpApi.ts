import type { TextGenerationApi } from './types'

const unreachable = 'サーバーに接続できませんでした。もう一度送信してください。'
const unreadable = '回答を取得できませんでした。もう一度送信してください。'

// server.py の POST /generate と POST /artifact を呼ぶ本物の実装。
// 接続できないときと、返事を読めないときは、利用者向けの定型文にする。
export function createHttpApi(baseUrl = ''): TextGenerationApi {
  async function post(path: string, body: unknown): Promise<{ output: string }> {
    let response: Response
    let data: { output?: unknown; error?: unknown }
    try {
      response = await fetch(baseUrl + path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      })
      data = await response.json()
    } catch (error) {
      throw new Error(unreachable, { cause: error })
    }
    if (!response.ok) {
      throw new Error(typeof data.error === 'string' ? data.error : unreadable)
    }
    if (typeof data.output !== 'string' || !data.output) throw new Error(unreadable)
    return { output: data.output }
  }

  return {
    generate: (input) => post('/generate', input),
    createArtifact: (input) => post('/artifact', input)
  }
}

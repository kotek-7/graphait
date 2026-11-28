import type { TextGenerationApi } from './types'

export interface MockApiOptions {
  // 返事までの待ち時間。待機中の表示を確かめるために、少し置く。
  delayMs?: number
}

const wait = async (ms: number): Promise<void> => {
  if (ms > 0) await new Promise((resolve) => setTimeout(resolve, ms))
}

// バックエンドの代わりに返事をする偽物。同じ入力には同じ返事を返す。
// 指示に「失敗」と書くと、エラーの表示を確かめられるよう、わざと失敗する。
export function createMockApi({ delayMs = 0 }: MockApiOptions = {}): TextGenerationApi {
  return {
    generate: async ({ instruction, context }) => {
      await wait(delayMs)
      if (instruction.includes('失敗')) {
        throw new Error('モックの失敗です。指示から「失敗」を外して、もう一度送信してください。')
      }
      return {
        output: [
          '**モックの回答です。**',
          '',
          `- 指示: ${instruction}`,
          `- 参照した履歴: ${context.length} 件`
        ].join('\n')
      }
    },

    createArtifact: async ({ context }) => {
      await wait(delayMs)
      return { output: `# 設計文書（モック）\n\n履歴 ${context.length} 件から作成しました。` }
    }
  }
}

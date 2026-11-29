import type { WriteQueue } from '../persistence/writeQueue'
import type { GraphaitApi } from './types'

export function spaceApi(id: string, queue: WriteQueue): GraphaitApi {
  async function flush(): Promise<void> {
    await queue.flush()
    if (queue.status() === 'error') throw new Error('生成に使うノードを保存できませんでした。')
  }
  return {
    ship: async (target, onPreview) => {
      await flush()
      return window.api.ship(id, target, onPreview)
    },
    generate: async (input, onPreview) => {
      await flush()
      return window.api.generate(id, input, onPreview)
    },
    createArtifact: async (input, onPreview) => {
      await flush()
      return window.api.createArtifact(id, input, onPreview)
    }
  }
}

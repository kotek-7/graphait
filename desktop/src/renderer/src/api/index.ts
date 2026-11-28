import { createMockApi } from './mockApi'
import type { GraphaitApi } from './types'

// バックエンドの方針が決まるまではモックを使う。つなぐときは、ここを createHttpApi() に替える。
export const api: GraphaitApi = createMockApi({ delayMs: 1200 })

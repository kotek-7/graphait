import { AppServer } from './appServer'
import type {
  ArtifactInput,
  GenerateInput,
  GenerateOutput,
  GenerationContext
} from '../renderer/src/api/types'

const documentPrompt =
  '対象ノードまでの会話に基づき、日本語の設計文書を作成してください。目的・確定した仕様・未決事項を区別し、ツールを使わず本文のみを Markdown で返してください。'
let server: AppServer | undefined
const busy = new Set<string>()

export function closeCodex(): void {
  server?.close()
}

function message(
  role: 'user' | 'assistant',
  text: string
): { type: 'message'; role: 'user' | 'assistant'; content: { type: string; text: string }[] } {
  return {
    type: 'message',
    role,
    content: [{ type: role === 'user' ? 'input_text' : 'output_text', text }]
  }
}

// 別の枝で実行した操作は、その枝の記録として渡す。現在のスレッドで実行した
// ツールの応答に見せかけると、対応する呼び出し ID が存在しない。
const toolKinds = new Set([
  'functionCallOutput',
  'commandExecution',
  'fileChange',
  'mcpToolCall',
  'dynamicToolCall',
  'collabAgentToolCall',
  'webSearch',
  'imageView',
  'imageGeneration'
])

async function contextItems(
  client: AppServer,
  context: GenerationContext[],
  signal: AbortSignal
): Promise<ReturnType<typeof message>[]> {
  const items: ReturnType<typeof message>[] = []
  for (const item of context) {
    if ('mention' in item) {
      items.push(message('user', '今回明示的に参照する過去の指示と回答：\n' + JSON.stringify(item)))
      continue
    }
    items.push(message('user', item.instruction))
    if (item.codex) {
      let cursor: string | null = null
      do {
        const page: { data: { item: { type: string } }[]; nextCursor: string | null } =
          await client.request('thread/items/list', { ...item.codex, cursor }, signal)
        const tools = page.data
          .map((entry) => entry.item)
          .filter((entry) => toolKinds.has(entry.type))
        if (tools.length)
          items.push(message('user', '参照した枝のツール履歴：\n' + JSON.stringify(tools)))
        cursor = page.nextCursor
      } while (cursor)
    }
    items.push(message('assistant', item.output))
  }
  return items
}

async function isTip(
  client: AppServer,
  threadId: string,
  turnId: string,
  signal: AbortSignal
): Promise<boolean> {
  const latest = await client.request<{ data: { id: string; status: string }[] }>(
    'thread/turns/list',
    { threadId, limit: 1, sortDirection: 'desc' },
    signal
  )
  return latest.data[0]?.id === turnId && latest.data[0].status === 'completed'
}

export async function runCodex(
  input: GenerateInput | ArtifactInput,
  kind: 'answer' | 'document',
  cancel?: AbortSignal,
  timeout = 150_000
): Promise<GenerateOutput> {
  const prompt = kind === 'document' ? documentPrompt : 'instruction' in input && input.instruction
  if (typeof prompt !== 'string' || !prompt.trim() || !Array.isArray(input.context)) {
    throw new Error('指示または会話履歴を読み取れませんでした。')
  }
  if (!server || server.signal.aborted) server = new AppServer()
  const client = server
  const deadline = AbortSignal.timeout(timeout)
  const signal = AbortSignal.any([client.signal, deadline, ...(cancel ? [cancel] : [])])
  const parent = input.parent
  // 同時に兄弟を作るとき、親を直接進められるのは最初の一件だけ。
  const claim = parent && kind === 'answer' && !input.context.length && !busy.has(parent.threadId)
  if (claim) busy.add(parent.threadId)
  try {
    await client.ready
    signal.throwIfAborted()
    let threadId: string | undefined
    if (claim && parent) {
      if (await isTip(client, parent.threadId, parent.turnId, signal)) {
        await client.request(
          'thread/resume',
          { threadId: parent.threadId, excludeTurns: true },
          signal
        )
        threadId = parent.threadId
      }
    }
    if (!threadId) {
      const options = kind === 'document' ? { sandbox: 'read-only' } : {}
      const result = parent
        ? await client.request<{ thread: { id: string } }>(
            'thread/fork',
            {
              threadId: parent.threadId,
              lastTurnId: parent.turnId,
              ...options,
              excludeTurns: true
            },
            signal
          )
        : await client.request<{ thread: { id: string } }>('thread/start', options, signal)
      threadId = result.thread.id
      if (parent && !(await isTip(client, threadId, parent.turnId, signal))) {
        throw new Error(
          '指定したターンで分岐できませんでした。Codex CLI のバージョンを確認してください。'
        )
      }
    }
    if (input.context.length) {
      await client.request(
        'thread/inject_items',
        { threadId, items: await contextItems(client, input.context, signal) },
        signal
      )
    }
    const result = await client.turn(threadId, prompt, signal)
    return kind === 'document' ? { output: result.output } : result
  } catch (error) {
    if (deadline.aborted)
      throw new Error('生成がタイムアウトしました。もう一度お試しください。', { cause: error })
    if (client.signal.aborted) throw client.signal.reason
    throw error
  } finally {
    if (claim && parent) busy.delete(parent.threadId)
  }
}

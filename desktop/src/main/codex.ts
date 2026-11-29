import type { ThreadItemsListResponse } from 'graphait-codex/v2/ThreadItemsListResponse'
import { AppServer } from './appServer'
import { editPolicy, documentPrompt, planContinuation, type GenerationAgent } from './generation'
import type { ArtifactInput, PreviewListener } from '../renderer/src/api/types'
import type { Turn, Mention } from '../renderer/src/domain/conversation'
import type { CodexTurn } from '../renderer/src/domain/node'

type GenerationContext = (Turn & { codex?: CodexTurn }) | Mention
interface CodexInput {
  cwd?: string
  parent?: CodexTurn
  context: GenerationContext[]
  instruction?: string
}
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
    if (item.source === 'file') {
      items.push(message('user', '添付ファイル：\n' + item.output))
      continue
    }
    items.push(message('user', item.instruction))
    if (item.codex) {
      let cursor: string | null = null
      do {
        const page: ThreadItemsListResponse = await client.request(
          'thread/items/list',
          { ...item.codex, cursor },
          signal
        )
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
  const latest = await client.request(
    'thread/turns/list',
    { threadId, limit: 1, sortDirection: 'desc' },
    signal
  )
  return latest.data[0]?.id === turnId && latest.data[0].status === 'completed'
}

export async function runCodex(
  input: CodexInput,
  kind: 'answer' | 'document' | 'files' | 'implementation',
  cancel?: AbortSignal,
  timeout = 150_000,
  onPreview?: PreviewListener
): Promise<{ output: string; codex?: CodexTurn }> {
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
          { threadId: parent.threadId, developerInstructions: editPolicy, excludeTurns: true },
          signal
        )
        threadId = parent.threadId
      }
    }
    if (!threadId) {
      const options = {
        ...(input.cwd ? { cwd: input.cwd } : {}),
        ...(kind === 'implementation'
          ? { sandbox: 'workspace-write' as const }
          : kind === 'files'
            ? { sandbox: 'read-only' as const }
            : { developerInstructions: editPolicy })
      }
      const result = parent
        ? await client.request(
            'thread/fork',
            {
              threadId: parent.threadId,
              lastTurnId: parent.turnId,
              ...options,
              excludeTurns: true
            },
            signal
          )
        : await client.request('thread/start', options, signal)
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
    const result = await client.turn(threadId, prompt, signal, onPreview)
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

export const codexAgent: GenerationAgent = {
  async composeFiles(instruction, signal, onPreview) {
    return (await runCodex({ instruction, context: [] }, 'files', signal, 900_000, onPreview))
      .output
  },
  async implement(instruction, cwd, signal, onPreview) {
    return (
      await runCodex(
        { instruction, cwd, context: [] },
        'implementation',
        signal,
        900_000,
        onPreview
      )
    ).output
  },
  async generate(input, signal, _readTools, onPreview, cwd) {
    const { parent, context } = codexInput(input, cwd)
    const { output, codex } = await runCodex(
      { cwd, parent, context, instruction: input.instruction },
      'answer',
      signal,
      undefined,
      onPreview
    )
    if (!codex) throw new Error('Codex の回答の再開地点を取得できませんでした。')
    return { output, checkpoint: { agent: 'codex', ...codex, ...(cwd ? { cwd } : {}) } }
  },
  createArtifact(input, signal, _readTools, onPreview, cwd) {
    return runCodex(codexInput(input, cwd), 'document', signal, undefined, onPreview)
  }
}

function codexInput(input: ArtifactInput, cwd?: string): CodexInput {
  const { checkpoint, extra } = planContinuation(input, 'codex', cwd)
  function ref(point: typeof checkpoint): CodexTurn | undefined {
    if (point?.agent === 'codex') return { threadId: point.threadId, turnId: point.turnId }
    return undefined
  }
  return {
    cwd,
    parent: ref(checkpoint),
    context: extra.map((item) => {
      if ('mention' in item) return item
      const { checkpoint, ...turn } = item
      return { ...turn, codex: ref(checkpoint) }
    })
  }
}

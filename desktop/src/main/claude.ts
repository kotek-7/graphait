import { getSessionMessages, query } from '@anthropic-ai/claude-agent-sdk'
import type { Options } from '@anthropic-ai/claude-agent-sdk'
import type { ArtifactInput, PreviewListener } from '../renderer/src/api/types'
import type { AgentCheckpoint } from '../renderer/src/domain/node'
import { claudeExecutable } from './cliPath'
import {
  editPolicy,
  documentPrompt,
  planContinuation,
  type GenerationAgent,
  type ReadTools,
  type AgentAnswer
} from './generation'

const busy = new Set<string>()

async function run(
  input: ArtifactInput,
  instruction: string,
  kind: 'answer' | 'document' | 'files' | 'implementation',
  cancel?: AbortSignal,
  readTools?: ReadTools,
  onPreview?: PreviewListener,
  cwd?: string
): Promise<AgentAnswer> {
  const implementing = kind === 'implementation'
  if (!instruction.trim()) throw new Error('指示を入力してください。')
  const { checkpoint, extra } = planContinuation(input, 'claude', cwd)
  const parent = checkpoint?.agent === 'claude' ? checkpoint : undefined
  const claim = parent && kind === 'answer' && !extra.length && !busy.has(parent.sessionId)
  if (claim) busy.add(parent.sessionId)
  const signal = AbortSignal.any([
    AbortSignal.timeout(implementing ? 900_000 : 150_000),
    ...(cancel ? [cancel] : [])
  ])
  const abortController = new AbortController()
  const abort = (): void => abortController.abort()
  signal.addEventListener('abort', abort, { once: true })
  try {
    let fork = false
    if (parent) {
      const history = await getSessionMessages(parent.sessionId)
      if (!history.some((message) => message.uuid === parent.messageId))
        throw new Error('指定した Claude の回答がセッションに見つかりません。')
      fork = !claim || history.at(-1)?.uuid !== parent.messageId
    }

    const records = extra.map((item) => {
      if ('mention' in item) return item
      const { checkpoint, ...turn } = item
      const tools = checkpoint?.agent === 'claude' ? readTools?.(item.id) : undefined
      return tools?.length ? { ...turn, tools } : turn
    })
    const prompt = records.length
      ? '参照する会話履歴（mention は明示的な再言及）：\n' +
        JSON.stringify(records) +
        '\n今回の指示：\n' +
        instruction
      : instruction
    signal.throwIfAborted()
    const options: Options = {
      resume: parent?.sessionId,
      ...(fork && parent ? { forkSession: true, resumeSessionAt: parent.messageId } : {}),
      abortController,
      includePartialMessages: Boolean(onPreview),
      ...(kind === 'answer' || kind === 'document'
        ? {
            systemPrompt: {
              type: 'preset' as const,
              preset: 'claude_code' as const,
              append: editPolicy,
              snapshot: false
            }
          }
        : {}),
      permissionMode: 'dontAsk',
      ...(cwd ? { cwd } : {}),
      ...(implementing
        ? {
            tools: ['Read', 'Write', 'Edit', 'Glob', 'Grep', 'Bash'],
            allowedTools: ['Write(./**)', 'Edit(./**)'],
            sandbox: { enabled: true, failIfUnavailable: true, allowUnsandboxedCommands: false }
          }
        : {}),
      ...(kind === 'files' ? { tools: [], strictMcpConfig: true, mcpServers: {} } : {}),
      pathToClaudeCodeExecutable: await claudeExecutable()
    }
    signal.throwIfAborted()
    const stream = query({ prompt, options })
    const toolHistory: unknown[] = []
    let preview = ''
    let messageId: string | undefined
    try {
      for await (const msg of stream) {
        if (onPreview && msg.type === 'stream_event' && !msg.parent_tool_use_id) {
          const event = msg.event
          if (event.type === 'message_start' && preview) {
            preview = ''
            onPreview(preview)
          }
          if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
            preview += event.delta.text
            onPreview(preview)
          }
        }
        if ((msg.type === 'assistant' || msg.type === 'user') && !msg.parent_tool_use_id) {
          const content = msg.message.content
          if (Array.isArray(content)) {
            if (msg.type === 'user') messageId = undefined
            toolHistory.push(
              ...content.filter(
                (block) => block.type === 'tool_use' || block.type === 'tool_result'
              )
            )
            if (msg.type === 'assistant') {
              messageId = content.some((block) => block.type === 'text') ? msg.uuid : undefined
            }
          }
        }
        if (msg.type !== 'result') continue
        signal.throwIfAborted()
        if (implementing && msg.subtype !== 'success')
          throw new Error(msg.errors.join('\n') || msg.subtype)
        if (implementing && msg.subtype === 'success' && msg.is_error)
          throw new Error(msg.result || '実装に失敗しました。')
        if (msg.subtype !== 'success' || msg.is_error || !msg.result.trim())
          throw new Error('Claude Code が生成を完了できませんでした。')
        if (!messageId) throw new Error('Claude の回答の再開地点を取得できませんでした。')
        const checkpoint: AgentCheckpoint = {
          agent: 'claude',
          ...(cwd ? { cwd } : {}),
          sessionId: msg.session_id,
          messageId
        }
        return {
          output: msg.result,
          checkpoint,
          ...(toolHistory.length ? { tools: toolHistory } : {})
        }
      }
      throw new Error('Claude Code が回答を返す前に終了しました。')
    } finally {
      stream.close()
    }
  } finally {
    signal.removeEventListener('abort', abort)
    if (claim && parent) busy.delete(parent.sessionId)
  }
}

export const claudeAgent: GenerationAgent = {
  composeFiles: async (prompt, signal) =>
    (await run({ context: [] }, prompt, 'files', signal)).output,
  implement: async (instruction, cwd, signal) =>
    (await run({ context: [] }, instruction, 'implementation', signal, undefined, undefined, cwd))
      .output,
  generate: (input, signal, readTools, onPreview, cwd) =>
    run(input, input.instruction, 'answer', signal, readTools, onPreview, cwd),
  async createArtifact(input, signal, readTools, onPreview, cwd) {
    const { output } = await run(
      input,
      documentPrompt,
      'document',
      signal,
      readTools,
      onPreview,
      cwd
    )
    return { output }
  }
}

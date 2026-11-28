import { beforeEach, expect, it, vi } from 'vitest'
import { claudeAgent } from './claude'

const sdk = vi.hoisted(() => ({
  getSessionMessages: vi.fn(),
  forkSession: vi.fn(),
  query: vi.fn()
}))
vi.mock('@anthropic-ai/claude-agent-sdk', () => sdk)
vi.mock('./cliPath', () => ({ claudeExecutable: async () => '/installed/claude' }))

const checkpoint = { agent: 'claude' as const, sessionId: 's', messageId: 'a' }
const a = { id: 1, parents: [], instruction: 'root', output: 'alpha', checkpoint }
beforeEach(() => {
  vi.resetAllMocks()
  sdk.getSessionMessages.mockResolvedValue([{ uuid: 'a' }])
  sdk.forkSession.mockResolvedValue({ sessionId: 'fork' })
  sdk.query.mockImplementation(() => {
    async function* messages(): AsyncGenerator<unknown> {
      yield {
        type: 'assistant',
        uuid: 'tool',
        message: { content: [{ type: 'tool_use', id: 'read' }] }
      }
      yield { type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 'read' }] } }
      yield {
        type: 'assistant',
        uuid: 'final',
        message: { content: [{ type: 'text', text: 'done' }] }
      }
      yield { type: 'result', subtype: 'success', session_id: 'new', result: 'done' }
    }
    return Object.assign(messages(), { close: vi.fn() })
  })
})

it('同時に同じ親から二つ生成しても一方だけが元のセッションを進める', async () => {
  const input = { sourceIds: [1], context: [a], instruction: 'child' }
  const [first] = await Promise.all([claudeAgent.generate(input), claudeAgent.generate(input)])
  expect(sdk.query.mock.calls.map(([request]) => request.options.resume).sort()).toEqual([
    'fork',
    's'
  ])
  expect(sdk.forkSession).toHaveBeenCalledWith('s', { upToMessageId: 'a' })
  expect(first.checkpoint).toMatchObject({
    messageId: 'final',
    toolHistory: [{ type: 'tool_use' }, { type: 'tool_result' }]
  })
})
it('合流には未共有の枝の操作記録と明示的な言及を一度ずつ渡す', async () => {
  const other = {
    id: 2,
    parents: [],
    instruction: 'other',
    output: 'beta',
    checkpoint: {
      ...checkpoint,
      sessionId: 'other',
      toolHistory: [{ type: 'tool_result', content: 'record' }]
    }
  }
  const mention = { mention: 1, instruction: a.instruction, output: a.output }
  await claudeAgent.generate({
    sourceIds: [1, 2],
    context: [a, other, mention],
    instruction: 'merge'
  })
  const { prompt, options } = sdk.query.mock.calls[0][0]
  expect(options.resume).toBe('fork')
  expect(JSON.parse(prompt.split('\n')[1])).toEqual([
    {
      id: 2,
      parents: [],
      instruction: 'other',
      output: 'beta',
      tools: other.checkpoint.toolHistory
    },
    mention
  ])
})
it('文書を専用セッションで作り、失われた参照では開始しない', async () => {
  expect(await claudeAgent.createArtifact({ sourceIds: [1], context: [a] })).toEqual({
    output: 'done'
  })
  expect(sdk.query.mock.calls[0][0].options).toMatchObject({ resume: 'fork', tools: [] })
  sdk.getSessionMessages.mockResolvedValue([])
  await expect(
    claudeAgent.generate({ sourceIds: [1], context: [a], instruction: 'child' })
  ).rejects.toThrow('見つかりません')
  expect(sdk.query).toHaveBeenCalledTimes(1)
})

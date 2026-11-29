import { beforeEach, expect, it, vi } from 'vitest'
import { editPolicy } from './generation'
import { claudeAgent } from './claude'

const sdk = vi.hoisted(() => ({
  getSessionMessages: vi.fn(),
  query: vi.fn()
}))
vi.mock('@anthropic-ai/claude-agent-sdk', () => sdk)
vi.mock('./cliPath', () => ({ claudeExecutable: async () => '/installed/claude' }))

const checkpoint = { agent: 'claude' as const, sessionId: 's', messageId: 'a' }
const a = { id: 1, parents: [], instruction: 'root', output: 'alpha', checkpoint }
beforeEach(() => {
  vi.resetAllMocks()
  sdk.getSessionMessages.mockResolvedValue([{ uuid: 'a' }])
  sdk.query.mockImplementation(() => {
    async function* messages(): AsyncGenerator<unknown> {
      for (const [text, parent] of [
        ['child', 'tool'],
        ['do', null],
        ['ne', null]
      ]) {
        yield {
          type: 'stream_event',
          parent_tool_use_id: parent,
          event: {
            type: 'content_block_delta',
            delta: { type: 'text_delta', text }
          }
        }
      }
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
  expect(sdk.query.mock.calls.map(([request]) => request.options)).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ resume: 's', forkSession: true, resumeSessionAt: 'a' }),
      expect.not.objectContaining({ forkSession: true })
    ])
  )
  for (const [request] of sdk.query.mock.calls) {
    expect(request.options.tools).toBeUndefined()
    expect(request.options.systemPrompt).toMatchObject({ append: editPolicy, snapshot: false })
  }
  expect(first.checkpoint).toEqual({ agent: 'claude', sessionId: 'new', messageId: 'final' })
  expect(first.tools).toMatchObject([{ type: 'tool_use' }, { type: 'tool_result' }])
})
it('合流には未共有の枝の操作記録と明示的な言及を一度ずつ渡す', async () => {
  const other = {
    id: 2,
    parents: [],
    instruction: 'other',
    output: 'beta',
    checkpoint: {
      ...checkpoint,
      sessionId: 'other'
    }
  }
  const mention = { mention: 1, instruction: a.instruction, output: a.output }
  const tools = [{ type: 'tool_result', content: 'record' }]
  const readTools = vi.fn(() => tools)
  await claudeAgent.generate(
    {
      sourceIds: [1, 2],
      context: [a, other, mention],
      instruction: 'merge'
    },
    undefined,
    readTools
  )
  expect(readTools.mock.calls).toEqual([[2]])
  const { prompt, options } = sdk.query.mock.calls[0][0]
  expect(options).toMatchObject({ resume: 's', forkSession: true, resumeSessionAt: 'a' })
  expect(JSON.parse(prompt.split('\n')[1])).toEqual([
    {
      id: 2,
      parents: [],
      instruction: 'other',
      output: 'beta',
      tools
    },
    mention
  ])
})
it('文書を専用セッションで作り、失われた参照では開始しない', async () => {
  expect(await claudeAgent.createArtifact({ sourceIds: [1], context: [a] })).toEqual({
    output: 'done'
  })
  expect(sdk.query.mock.calls[0][0].options).toMatchObject({
    resume: 's',
    forkSession: true,
    resumeSessionAt: 'a'
  })
  expect(sdk.query.mock.calls[0][0].options.tools).toBeUndefined()
  sdk.getSessionMessages.mockResolvedValue([])
  await expect(
    claudeAgent.generate({ sourceIds: [1], context: [a], instruction: 'child' })
  ).rejects.toThrow('見つかりません')
  expect(sdk.query).toHaveBeenCalledTimes(1)
})

it('親エージェントの本文だけをストリーミングする', async () => {
  const preview = vi.fn()
  const answer = await claudeAgent.generate(
    { context: [], instruction: 'root' },
    undefined,
    undefined,
    preview
  )
  expect(sdk.query.mock.calls[0][0].options.includePartialMessages).toBe(true)
  expect(preview.mock.calls.flat()).toEqual(['do', 'done'])
  expect(answer.output).toBe('done')
})

import { expect, it } from 'vitest'
import { planContinuation } from './generation'
import type { AgentCheckpoint } from '../renderer/src/domain/node'

it.each<AgentCheckpoint>([
  { agent: 'codex', threadId: 'thread', turnId: 'turn' },
  { agent: 'claude', sessionId: 'session', messageId: 'message' }
])('$agent は再開地点の先祖を省き、追加の枝と言及を保持する', (checkpoint) => {
  const root = { id: 1, parents: [], instruction: '根', output: '1' }
  const base = { ...root, id: 2, parents: [1], checkpoint }
  const other = { ...root, id: 3, parents: [1] }
  const mention = { mention: 1, instruction: '根', output: '1' }
  const context = [root, base, other, mention]
  expect(planContinuation({ sourceIds: [2, 3, 1], context }, checkpoint.agent)).toEqual({
    checkpoint,
    extra: [other, mention]
  })
  expect(planContinuation({ sourceIds: [1], context: [root] }, checkpoint.agent).extra).toEqual([
    root
  ])
})

it('作業フォルダを変更・解除した後は保存済みの会話を新しいセッションに渡す', () => {
  const checkpoint = { agent: 'claude' as const, sessionId: 's', messageId: 'm', cwd: '/old' }
  const context = [{ id: 1, parents: [], instruction: '質問', output: '回答', checkpoint }]
  const input = { sourceIds: [1], context }
  expect(planContinuation(input, 'claude', '/old')).toEqual({ checkpoint, extra: [] })
  expect(planContinuation(input, 'claude', '/new')).toEqual({ extra: context })
  expect(planContinuation(input, 'claude')).toEqual({ extra: context })
})

import type { InitializeParams } from 'graphait-codex/InitializeParams'
import type { InitializeResponse } from 'graphait-codex/InitializeResponse'
import type { ThreadStartParams } from 'graphait-codex/v2/ThreadStartParams'
import type { ThreadStartResponse } from 'graphait-codex/v2/ThreadStartResponse'
import type { ThreadResumeParams } from 'graphait-codex/v2/ThreadResumeParams'
import type { ThreadResumeResponse } from 'graphait-codex/v2/ThreadResumeResponse'
import type { ThreadForkParams } from 'graphait-codex/v2/ThreadForkParams'
import type { ThreadForkResponse } from 'graphait-codex/v2/ThreadForkResponse'
import type { ThreadTurnsListParams } from 'graphait-codex/v2/ThreadTurnsListParams'
import type { ThreadTurnsListResponse } from 'graphait-codex/v2/ThreadTurnsListResponse'
import type { ThreadItemsListParams } from 'graphait-codex/v2/ThreadItemsListParams'
import type { ThreadItemsListResponse } from 'graphait-codex/v2/ThreadItemsListResponse'
import type { ThreadInjectItemsParams } from 'graphait-codex/v2/ThreadInjectItemsParams'
import type { ThreadInjectItemsResponse } from 'graphait-codex/v2/ThreadInjectItemsResponse'
import type { TurnStartParams } from 'graphait-codex/v2/TurnStartParams'
import type { TurnStartResponse } from 'graphait-codex/v2/TurnStartResponse'
import type { TurnInterruptParams } from 'graphait-codex/v2/TurnInterruptParams'
import type { TurnInterruptResponse } from 'graphait-codex/v2/TurnInterruptResponse'
import type { AgentMessageDeltaNotification } from 'graphait-codex/v2/AgentMessageDeltaNotification'
import type { ItemStartedNotification } from 'graphait-codex/v2/ItemStartedNotification'
import type { ItemCompletedNotification } from 'graphait-codex/v2/ItemCompletedNotification'
import type { TurnCompletedNotification } from 'graphait-codex/v2/TurnCompletedNotification'

export interface Methods {
  initialize: [InitializeParams, InitializeResponse]
  'thread/start': [ThreadStartParams, ThreadStartResponse]
  'thread/resume': [ThreadResumeParams, ThreadResumeResponse]
  'thread/fork': [ThreadForkParams, ThreadForkResponse]
  'thread/turns/list': [ThreadTurnsListParams, ThreadTurnsListResponse]
  'thread/items/list': [ThreadItemsListParams, ThreadItemsListResponse]
  'thread/inject_items': [ThreadInjectItemsParams, ThreadInjectItemsResponse]
  'turn/start': [TurnStartParams, TurnStartResponse]
  'turn/interrupt': [TurnInterruptParams, TurnInterruptResponse]
}

export const deltaMethods = [
  'item/commandExecution/outputDelta',
  'item/plan/delta',
  'item/reasoning/summaryTextDelta',
  'item/fileChange/outputDelta'
] as const
type ItemRef = Omit<AgentMessageDeltaNotification, 'delta'>
export type TurnNotification =
  | {
      method: (typeof deltaMethods)[number]
      params: AgentMessageDeltaNotification & { summaryIndex?: number }
    }
  | { method: 'item/mcpToolCall/progress'; params: ItemRef & { message: string } }
  | {
      method: 'item/fileChange/patchUpdated'
      params: ItemRef & { changes: import('graphait-codex/v2/FileUpdateChange').FileUpdateChange[] }
    }
  | {
      method: 'turn/plan/updated'
      params: Omit<ItemRef, 'itemId'> & { plan: { step: string; status: string }[] }
    }
  | { method: 'item/agentMessage/delta'; params: AgentMessageDeltaNotification }
  | { method: 'item/started'; params: ItemStartedNotification }
  | { method: 'item/completed'; params: ItemCompletedNotification }
  | { method: 'turn/completed'; params: TurnCompletedNotification }

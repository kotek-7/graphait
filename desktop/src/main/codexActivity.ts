import { stripVTControlCharacters } from 'node:util'
import type { Activity } from '../renderer/src/api/types'
import type { FileUpdateChange } from 'graphait-codex/v2/FileUpdateChange'
import type { TurnNotification } from './rpcTypes'

function files(changes: FileUpdateChange[]): string {
  return changes.map((change) => change.kind.type + ' ' + change.path).join('\n')
}

export class CodexActivity {
  private items = new Map<string, Activity>()

  entries(): Activity[] {
    return [...this.items.values()]
  }

  private set(id: string, label: string, detail: string, status: Activity['status']): boolean {
    const clean = stripVTControlCharacters(detail).replace(/\r(?!\n)/g, '\n')
    this.items.set(id, {
      id,
      label,
      detail: clean.length > 4096 ? '…' + clean.slice(-4095) : clean,
      status
    })
    if (this.items.size > 48) this.items.delete(this.items.keys().next().value!)
    return true
  }

  update(event: TurnNotification): boolean {
    if (event.method === 'turn/plan/updated') {
      return this.set(
        'turn-plan',
        '計画',
        event.params.plan
          .map(
            (s) =>
              (s.status === 'completed' ? '✓ ' : s.status === 'inProgress' ? '› ' : '· ') + s.step
          )
          .join('\n'),
        event.params.plan.every((step) => step.status === 'completed') ? 'done' : 'running'
      )
    }
    if ('itemId' in event.params) {
      const p = event.params
      const entry = this.items.get(p.itemId)
      if (!entry) return false
      const text =
        'changes' in p
          ? files(p.changes)
          : entry.detail + ('message' in p ? '\n' + p.message : p.delta)
      return this.set(entry.id, entry.label, text, entry.status)
    }
    if (event.method !== 'item/started' && event.method !== 'item/completed') return false
    const i = event.params.item
    const prior = this.items.get(i.id)?.detail ?? ''
    const status =
      ('status' in i && (i.status === 'failed' || i.status === 'declined')) ||
      (i.type === 'commandExecution' && i.exitCode != null && i.exitCode !== 0)
        ? 'failed'
        : event.method === 'item/started'
          ? 'running'
          : 'done'
    const put = (label: string, detail: string): boolean =>
      this.set(i.id, label, detail || prior, status)
    switch (i.type) {
      case 'agentMessage':
        return i.phase === 'commentary' && put('Codex', i.text)
      case 'reasoning':
        return put('思考の要約', i.summary?.join('\n') ?? '')
      case 'plan':
        return put('計画', i.text)
      case 'commandExecution':
        return put(
          '$ ' + i.command + (i.exitCode != null ? ' · exit ' + i.exitCode : ''),
          i.aggregatedOutput ?? prior
        )
      case 'fileChange':
        return put('ファイルの編集', files(i.changes))
      case 'webSearch':
        return put('検索', i.query)
      case 'mcpToolCall':
        return put(
          i.server + ' / ' + i.tool,
          i.error?.message ??
            (i.result?.content ?? [])
              .flatMap((c) =>
                c && typeof c === 'object' && 'text' in c && typeof c.text === 'string'
                  ? [c.text]
                  : []
              )
              .join('\n')
        )
      case 'dynamicToolCall':
        return put(
          i.tool,
          (i.contentItems ?? []).flatMap((c) => (c.type === 'inputText' ? [c.text] : [])).join('\n')
        )
      case 'collabAgentToolCall':
        return put(i.tool, i.prompt ?? '')
      case 'subAgentActivity':
        return put('エージェント', i.agentPath)
      case 'imageView':
        return put('画像を表示', i.path)
      case 'imageGeneration':
        return put('画像を生成', '')
      case 'contextCompaction':
        return put('コンテクストを圧縮', '')
      default:
        return false
    }
  }
}

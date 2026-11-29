import { CodexActivity } from './codexActivity'
import { deltaMethods } from './rpcTypes'
import { EventEmitter, on } from 'node:events'
import { cliPath } from './cliPath'
import { createInterface } from 'node:readline'
import { execa } from 'execa'
import type { PreviewListener } from '../renderer/src/api/types'
import type { CodexTurn } from '../renderer/src/domain/node'

import type { Methods, TurnNotification } from './rpcTypes'

interface RpcMessage {
  id?: number | string
  method?: string
  params?: unknown
  result?: unknown
  error?: { message: string }
}

// 改行区切りの JSON-RPC。同じプロセスで複数の枝の応答・通知を受ける。
export class AppServer {
  private child = execa('codex', ['app-server', '--stdio'], {
    env: { PATH: cliPath() },
    stdin: 'pipe',
    stdout: 'pipe',
    stderr: 'ignore',
    buffer: false,
    windowsHide: true
  })
  private events = new EventEmitter()
  private stopped = new AbortController()
  readonly signal = this.stopped.signal
  private serial = 0
  private pending = new Map<number, (message: RpcMessage) => void>()
  readonly ready: Promise<void>

  constructor() {
    this.events.setMaxListeners(0)
    this.child.stdin.on('error', () => this.close())
    createInterface({ input: this.child.stdout }).on('line', (line) => {
      if (this.signal.aborted) return
      let message: RpcMessage
      try {
        message = JSON.parse(line)
      } catch {
        this.close()
        return
      }
      if (message.method && message.id !== undefined) {
        // GUI が仲介できない承認・入力要求を暗黙に許可しない。
        this.write({
          id: message.id,
          error: { code: -32601, message: 'Interactive request unsupported' }
        })
      } else if (message.id !== undefined) {
        this.pending.get(Number(message.id))?.(message)
      } else if (
        deltaMethods.some((method) => method === message.method) ||
        message.method === 'turn/plan/updated' ||
        message.method === 'item/mcpToolCall/progress' ||
        message.method === 'item/fileChange/patchUpdated' ||
        message.method === 'item/started' ||
        message.method === 'item/agentMessage/delta' ||
        message.method === 'item/completed' ||
        message.method === 'turn/completed'
      ) {
        this.events.emit('notification', message)
      }
    })
    void this.child.then(
      () => this.close(),
      (error) =>
        this.close(
          error.code === 'ENOENT'
            ? 'Codex CLI が見つかりません。'
            : 'Codex との接続が終了しました。'
        )
    )
    this.ready = this.request(
      'initialize',
      {
        clientInfo: { name: 'graphait', title: 'Graphait', version: '1' },
        capabilities: null
      },
      AbortSignal.any([this.signal, AbortSignal.timeout(15_000)])
    ).then(
      () => this.write({ method: 'initialized' }),
      (error) => {
        this.close()
        throw error
      }
    )
  }

  close(message = 'Codex との接続が終了しました。'): void {
    if (this.signal.aborted) return
    this.stopped.abort(new Error(message))
    this.pending.clear()
    this.child.kill()
  }

  private write(message: object): void {
    this.signal.throwIfAborted()
    this.child.stdin.write(JSON.stringify(message) + '\n')
  }

  async request<M extends keyof Methods>(
    method: M,
    params: Methods[M][0],
    signal: AbortSignal,
    onLateResult?: (result: Methods[M][1]) => void
  ): Promise<Methods[M][1]> {
    type T = Methods[M][1]
    signal = AbortSignal.any([signal, this.signal])
    signal.throwIfAborted()
    const id = ++this.serial
    let aborted = false
    const reply = new Promise<T>((resolve, reject) => {
      const abort = (): void => {
        aborted = true
        if (!onLateResult || this.signal.aborted) this.pending.delete(id)
        reject(signal.reason)
      }
      signal.addEventListener('abort', abort, { once: true })
      this.pending.set(id, (msg) => {
        this.pending.delete(id)
        signal.removeEventListener('abort', abort)
        if (msg.error) reject(new Error(msg.error.message))
        else if (aborted) onLateResult?.(msg.result as T)
        else resolve(msg.result as T)
      })
      try {
        this.write({ id, method, params })
      } catch (error) {
        this.pending.delete(id)
        signal.removeEventListener('abort', abort)
        reject(error)
      }
    })
    return reply
  }

  private interrupt(threadId: string, turnId: string): void {
    if (this.signal.aborted) return
    void this.request(
      'turn/interrupt',
      { threadId, turnId },
      AbortSignal.any([this.signal, AbortSignal.timeout(5000)])
    ).catch(() => {})
  }

  async turn(
    threadId: string,
    text: string,
    signal: AbortSignal,
    onPreview?: PreviewListener
  ): Promise<{ output: string; codex: CodexTurn }> {
    const notifications = on(this.events, 'notification', { signal }) as NodeJS.AsyncIterator<
      [TurnNotification]
    >
    let turnId: string | undefined
    try {
      const result = await this.request(
        'turn/start',
        {
          threadId,
          input: [{ type: 'text', text, text_elements: [] }]
        },
        signal,
        // 開始要求の送信後は、画面が先に閉じても応答から ID を回収する。
        (late) => this.interrupt(threadId, late.turn.id)
      )
      turnId = result.turn.id
      let output = ''
      let itemId: string | undefined
      let preview = ''
      const activity = new CodexActivity()
      const publish = (): void => onPreview?.(preview, activity.entries())
      for await (const [message] of notifications) {
        if (message.params.threadId !== threadId) continue
        if ('turnId' in message.params && message.params.turnId !== turnId) continue
        if (onPreview && activity.update(message)) publish()
        if (onPreview && message.method === 'item/started') {
          const item = message.params.item
          if (item.type === 'agentMessage' && item.phase !== 'commentary') {
            itemId = item.id
            preview = item.text
            publish()
          }
        }
        if (
          onPreview &&
          message.method === 'item/agentMessage/delta' &&
          message.params.itemId === itemId
        ) {
          preview += message.params.delta
          publish()
        }
        if (
          message.method === 'item/completed' &&
          message.params.item.type === 'agentMessage' &&
          message.params.item.phase !== 'commentary'
        ) {
          output = message.params.item.text.trim()
        }
        if (message.method === 'turn/completed' && message.params.turn.id === turnId) {
          if (message.params.turn.status !== 'completed')
            throw new Error(message.params.turn.error?.message || '生成が中断されました。')
          if (!output) throw new Error('Codex から空の回答が返りました。')
          return { output, codex: { threadId, turnId } }
        }
      }
      throw new Error('Codex との接続が終了しました。')
    } finally {
      await notifications.return?.()
      if (signal.aborted && turnId) this.interrupt(threadId, turnId)
    }
  }
}

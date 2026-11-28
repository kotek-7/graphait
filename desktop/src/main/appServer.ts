import { EventEmitter, on } from 'node:events'
import { homedir } from 'node:os'
import { delimiter, join } from 'node:path'
import { createInterface } from 'node:readline'
import { execa } from 'execa'
import type { CodexTurn } from '../renderer/src/domain/node'

interface RpcMessage {
  id?: number | string
  method?: string
  params?: unknown
  result?: unknown
  error?: { message: string }
}

function cliPath(): string {
  return [
    process.env.PATH,
    join(homedir(), '.local/bin'),
    join(process.env.MISE_DATA_DIR || join(homedir(), '.local/share/mise'), 'shims'),
    ...(process.platform === 'win32'
      ? [join(process.env.APPDATA || homedir(), 'npm')]
      : ['/opt/homebrew/bin', '/usr/local/bin'])
  ]
    .filter(Boolean)
    .join(delimiter)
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
      } else if (message.method) {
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
        capabilities: {}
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
    this.child.kill()
  }

  private write(message: object): void {
    this.signal.throwIfAborted()
    this.child.stdin.write(JSON.stringify(message) + '\n')
  }

  async request<T>(method: string, params: object, signal: AbortSignal): Promise<T> {
    signal.throwIfAborted()
    const id = ++this.serial
    let abort: () => void = () => {}
    try {
      return await new Promise<T>((resolve, reject) => {
        abort = () => reject(signal.reason)
        signal.addEventListener('abort', abort, { once: true })
        this.pending.set(id, (msg) =>
          msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result as T)
        )
        this.write({ id, method, params })
      })
    } finally {
      signal.removeEventListener('abort', abort)
      this.pending.delete(id)
    }
  }

  async turn(
    threadId: string,
    text: string,
    signal: AbortSignal
  ): Promise<{ output: string; codex: CodexTurn }> {
    const notifications = on(this.events, 'notification', { signal })
    let turnId: string | undefined
    try {
      const result = await this.request<{ turn: { id: string } }>(
        'turn/start',
        {
          threadId,
          input: [{ type: 'text', text }]
        },
        signal
      )
      turnId = result.turn.id
      let output = ''
      for await (const [message] of notifications) {
        const p = message.params
        if (p?.threadId !== threadId) continue
        if (
          message.method === 'item/completed' &&
          p.turnId === turnId &&
          p.item.type === 'agentMessage' &&
          p.item.phase !== 'commentary'
        ) {
          output = p.item.text.trim()
        }
        if (message.method === 'turn/completed' && p.turn.id === turnId) {
          if (p.turn.status !== 'completed')
            throw new Error(p.turn.error?.message || '生成が中断されました。')
          if (!output) throw new Error('Codex から空の回答が返りました。')
          return { output, codex: { threadId, turnId } }
        }
      }
      throw new Error('Codex との接続が終了しました。')
    } finally {
      await notifications.return?.()
      if (signal.aborted && turnId && !this.signal.aborted) {
        void this.request(
          'turn/interrupt',
          { threadId, turnId },
          AbortSignal.any([this.signal, AbortSignal.timeout(5000)])
        ).catch(() => {})
      }
    }
  }
}

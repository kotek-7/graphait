import type { GraphNode, NodeId } from '../domain/node'
import type { Change, GraphRepository } from './repository'

export type SaveStatus = 'idle' | 'saving' | 'error'

export interface WriteQueueOptions {
  // 座標の変更を、最後の変更からこの時間だけ待ってまとめる。
  debounceMs?: number
  // 失敗したときの最初の待ち時間。以降は倍々にする。
  retryDelayMs?: number
  // 自動で再試行する回数。使い切ったら error にして止まる。
  maxRetries?: number
}

export interface WriteQueue {
  enqueue: (change: Change) => void
  // 溜まっている変更を今すぐ書き、終わるか error になるまで待つ。
  flush: () => Promise<void>
  // error で止まったあとに、もう一度書く。
  retry: () => void
  status: () => SaveStatus
  subscribe: (listener: () => void) => () => void
}

interface Pending {
  upserts: Map<NodeId, GraphNode>
  moves: Map<NodeId, { x: number; y: number }>
  removes: Set<NodeId>
}

const emptyPending = (): Pending => ({ upserts: new Map(), moves: new Map(), removes: new Set() })

const isEmpty = (p: Pending): boolean => !p.upserts.size && !p.moves.size && !p.removes.size

// 同じノードへの変更は、最新の一つにまとめる。追加と座標の変更は、追加の中に畳む。
function merge(p: Pending, change: Change): void {
  if (change.type === 'upsert-node') {
    const { id } = change.node
    p.upserts.set(id, change.node)
    p.moves.delete(id)
    p.removes.delete(id)
  } else if (change.type === 'move-nodes') {
    for (const { id, x, y } of change.positions) {
      const upsert = p.upserts.get(id)
      if (upsert) p.upserts.set(id, { ...upsert, x, y })
      else if (!p.removes.has(id)) p.moves.set(id, { x, y })
    }
  } else {
    for (const id of change.ids) {
      p.upserts.delete(id)
      p.moves.delete(id)
      p.removes.add(id)
    }
  }
}

// 失敗した一括分を戻す。失敗中に積まれた新しい変更を優先する。
function restore(p: Pending, failed: Pending): void {
  for (const [id, node] of failed.upserts) {
    if (p.upserts.has(id) || p.removes.has(id)) continue
    const move = p.moves.get(id)
    p.upserts.set(id, move ? { ...node, ...move } : node)
    p.moves.delete(id)
  }
  for (const [id, position] of failed.moves) {
    if (p.upserts.has(id) || p.moves.has(id) || p.removes.has(id)) continue
    p.moves.set(id, position)
  }
  for (const id of failed.removes) {
    if (!p.upserts.has(id)) p.removes.add(id)
  }
}

function toChanges(p: Pending): Change[] {
  const changes: Change[] = [...p.upserts.values()].map((node) => ({ type: 'upsert-node', node }))
  if (p.moves.size) {
    changes.push({
      type: 'move-nodes',
      positions: [...p.moves].map(([id, { x, y }]) => ({ id, x, y }))
    })
  }
  if (p.removes.size) changes.push({ type: 'remove-nodes', ids: [...p.removes] })
  return changes
}

// 書き込みキュー。操作は保存の完了を待たない。変更はここに積まれ、裏で一件ずつ順番に書かれる。
export function createWriteQueue(
  repository: Pick<GraphRepository, 'apply'>,
  { debounceMs = 300, retryDelayMs = 500, maxRetries = 4 }: WriteQueueOptions = {}
): WriteQueue {
  let pending = emptyPending()
  let inFlight = false
  let timer: ReturnType<typeof setTimeout> | undefined
  let timerKind: 'urgent' | 'debounce' | undefined
  let retries = 0
  let current: SaveStatus = 'idle'
  const listeners = new Set<() => void>()
  const waiters: (() => void)[] = []

  function setStatus(next: SaveStatus): void {
    if (current === next) return
    current = next
    for (const listener of listeners) listener()
  }

  function settle(): void {
    for (const resolve of waiters.splice(0)) resolve()
  }

  function schedule(kind: 'urgent' | 'debounce', delay: number): void {
    if (timer !== undefined) {
      // 急ぎの予約は、あとから来た座標の待ち時間で遅らせない。
      if (kind === 'debounce' && timerKind === 'urgent') return
      clearTimeout(timer)
    }
    timerKind = kind
    timer = setTimeout(() => {
      timer = undefined
      timerKind = undefined
      void run()
    }, delay)
  }

  async function run(): Promise<void> {
    if (inFlight) return
    if (isEmpty(pending)) {
      setStatus('idle')
      settle()
      return
    }
    const batch = pending
    pending = emptyPending()
    inFlight = true
    setStatus('saving')
    try {
      await repository.apply(toChanges(batch))
      retries = 0
    } catch {
      restore(pending, batch)
      retries += 1
      inFlight = false
      if (retries > maxRetries) {
        setStatus('error')
        settle()
      } else {
        schedule('urgent', retryDelayMs * 2 ** (retries - 1))
      }
      return
    }
    inFlight = false
    if (isEmpty(pending)) {
      setStatus('idle')
      settle()
    } else {
      schedule('urgent', 0)
    }
  }

  return {
    enqueue: (change) => {
      merge(pending, change)
      retries = 0
      setStatus('saving')
      if (change.type === 'move-nodes') schedule('debounce', debounceMs)
      else schedule('urgent', 0)
    },

    flush: () => {
      if (isEmpty(pending) && !inFlight) return Promise.resolve()
      return new Promise<void>((resolve) => {
        waiters.push(resolve)
        if (inFlight) return
        if (timer !== undefined) clearTimeout(timer)
        timer = undefined
        timerKind = undefined
        void run()
      })
    },

    retry: () => {
      retries = 0
      if (isEmpty(pending)) return
      setStatus('saving')
      schedule('urgent', 0)
    },

    status: () => current,

    subscribe: (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    }
  }
}

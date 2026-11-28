import { describe, expect, it, vi } from 'vitest'
import { dispatchKey, isEditableTarget } from './dispatch'
import { createRegistry } from './registry'

// DOM のない環境でも動くよう、必要な部分だけを持つ偽のイベントを使う。
function keydown(
  key: string,
  patch: Record<string, unknown> = {}
): KeyboardEvent & { prevented: boolean } {
  const event = {
    key,
    ctrlKey: false,
    shiftKey: false,
    altKey: false,
    metaKey: false,
    isComposing: false,
    defaultPrevented: false,
    target: null,
    prevented: false,
    preventDefault() {
      event.prevented = true
    },
    ...patch
  }
  return event as unknown as KeyboardEvent & { prevented: boolean }
}

describe('dispatchKey', () => {
  const run = vi.fn()
  const registry = createRegistry([
    { id: 'pan', title: '移動', group: 'g', scope: 'graph', keys: ['j'], run },
    { id: 'enter', title: '入力', group: 'g', scope: 'graph', keys: ['Enter'], run }
  ])

  it('一致したコマンドを実行し、ブラウザーの既定の動きを止める', () => {
    run.mockClear()
    const event = keydown('j')
    expect(dispatchKey(event, registry, 'graph', {})).toBe(true)
    expect(run).toHaveBeenCalledOnce()
    expect(event.prevented).toBe(true)
  })

  it('一致しなければ、何もしない', () => {
    run.mockClear()
    const event = keydown('z')
    expect(dispatchKey(event, registry, 'graph', {})).toBe(false)
    expect(run).not.toHaveBeenCalled()
    expect(event.prevented).toBe(false)
  })

  it('日本語入力の変換中は、何もしない', () => {
    run.mockClear()
    expect(dispatchKey(keydown('j', { isComposing: true }), registry, 'graph', {})).toBe(false)
    expect(run).not.toHaveBeenCalled()
  })

  it('すでに別の処理が止めたキーは、何もしない', () => {
    run.mockClear()
    expect(dispatchKey(keydown('j', { defaultPrevented: true }), registry, 'graph', {})).toBe(false)
    expect(run).not.toHaveBeenCalled()
  })

  it('場面が違えば、何もしない', () => {
    run.mockClear()
    expect(dispatchKey(keydown('j'), registry, 'reader', {})).toBe(false)
  })
})

describe('isEditableTarget', () => {
  it('Element でないものは、入力欄ではない', () => {
    expect(isEditableTarget(null)).toBe(false)
    expect(isEditableTarget({} as EventTarget)).toBe(false)
  })
})

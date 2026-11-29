import { describe, expect, it, vi } from 'vitest'
import branchMerge from '../domain/fixtures/branch-merge.json'
import type { GraphNode } from '../domain/node'
import { createGraphStore } from '../store/graphStore'
import type { CommandContext } from './context'
import { commands, registry } from './commands'
import type { KeyEventLike } from './keys'
import type { Scope } from './registry'

const demo = (): GraphNode[] => {
  // 座標は、上から 1 → 2・3 → 4 に並ぶ位置にする。
  const placed: Record<number, [number, number]> = {
    1: [0, 0],
    2: [-262, 520],
    3: [262, 520],
    4: [0, 930]
  }
  return (structuredClone(branchMerge) as GraphNode[]).map((node) => ({
    ...node,
    x: placed[node.id][0],
    y: placed[node.id][1]
  }))
}

const press = (key: string, patch: Partial<KeyEventLike> = {}): KeyEventLike => ({
  key,
  ctrlKey: false,
  shiftKey: false,
  altKey: false,
  metaKey: false,
  ...patch
})

interface Setup {
  ctx: CommandContext
  graph: ReturnType<typeof createGraphStore>
  spies: {
    pan: ReturnType<typeof vi.fn>
    zoomBy: ReturnType<typeof vi.fn>
    zoomReset: ReturnType<typeof vi.fn>
    fit: ReturnType<typeof vi.fn>
    scrollBy: ReturnType<typeof vi.fn>
    scrollTo: ReturnType<typeof vi.fn>
    toggleGuide: ReturnType<typeof vi.fn>
    closeGuide: ReturnType<typeof vi.fn>
    focusNodeInput: ReturnType<typeof vi.fn>
    focusAfterRender: ReturnType<typeof vi.fn>
    blur: ReturnType<typeof vi.fn>
  }
  editing: { value: boolean }
}

function setup(): Setup {
  const graph = createGraphStore(demo())
  const editing = { value: false }
  const spies = {
    pan: vi.fn(),
    zoomBy: vi.fn(),
    zoomReset: vi.fn(),
    fit: vi.fn(),
    scrollBy: vi.fn(),
    scrollTo: vi.fn(),
    toggleGuide: vi.fn(),
    closeGuide: vi.fn(),
    focusNodeInput: vi.fn(() => true),
    focusAfterRender: vi.fn(),
    blur: vi.fn()
  }
  const ctx: CommandContext = {
    graph,
    view: {
      pan: spies.pan,
      zoomBy: spies.zoomBy,
      zoomReset: spies.zoomReset,
      fit: spies.fit,
      size: () => ({ width: 1000, height: 800 })
    },
    reader: { scrollBy: spies.scrollBy, scrollTo: spies.scrollTo, height: () => 600 },
    guide: { toggle: spies.toggleGuide, close: spies.closeGuide },
    focusNodeInput: spies.focusNodeInput,
    focusAfterRender: spies.focusAfterRender,
    editing: () => editing.value,
    blur: spies.blur
  }
  return { ctx, graph, spies, editing }
}

// 実際の入力と同じ経路（キーから探して実行）で確かめる。
function type(
  s: Setup,
  key: string,
  patch: Partial<KeyEventLike> = {},
  scope: Scope = 'graph',
  editable = false
): boolean {
  const command = registry.find(press(key, patch), scope, s.ctx, { editable })
  command?.run(s.ctx)
  return command !== undefined
}

describe('キーの一覧', () => {
  it('登録は重複なく成り立っている（読み込み時に検査される）', () => {
    expect(registry.commands).toBe(commands)
    expect(new Set(commands.map((c) => c.id)).size).toBe(commands.length)
  })
})

describe('画面を動かす', () => {
  it('j と k は、Codex の pager と同じ向きに、内容を上下へ動かす', () => {
    const s = setup()
    type(s, 'j')
    type(s, 'k')
    expect(s.spies.pan.mock.calls).toEqual([
      [0, -120],
      [0, 120]
    ])
  })

  it('h と l は左右、大文字は大きく動かす', () => {
    const s = setup()
    type(s, 'h')
    type(s, 'l')
    type(s, 'J', { shiftKey: true })
    expect(s.spies.pan.mock.calls).toEqual([
      [120, 0],
      [-120, 0],
      [0, -480]
    ])
  })

  it('ページ送り・半ページ送りは、画面の高さに合わせる', () => {
    const s = setup()
    type(s, 'PageDown')
    type(s, ' ')
    type(s, 'PageUp')
    type(s, ' ', { shiftKey: true })
    type(s, 'd', { ctrlKey: true })
    type(s, 'u', { ctrlKey: true })
    expect(s.spies.pan.mock.calls).toEqual([
      [0, -720],
      [0, -720],
      [0, 720],
      [0, 720],
      [0, -400],
      [0, 400]
    ])
  })

  it('+ と = で拡大、- で縮小、0 で 100% に戻す', () => {
    const s = setup()
    type(s, '+', { shiftKey: true })
    type(s, '=')
    type(s, '-')
    type(s, '0')
    expect(s.spies.zoomBy.mock.calls).toEqual([[1.25], [1.25], [0.8]])
    expect(s.spies.zoomReset).toHaveBeenCalledOnce()
  })

  it('Home で全体、. で選んだノード（選んでいるときだけ）を表示する', () => {
    const s = setup()
    type(s, 'Home')
    expect(s.spies.fit).toHaveBeenLastCalledWith()
    expect(type(s, '.')).toBe(false)
    s.graph.getState().select(2, true)
    type(s, '.')
    expect(s.spies.fit).toHaveBeenLastCalledWith([2])
  })
})

describe('ノードを選ぶ', () => {
  it('矢印で、グラフの上を移る。選んだノードは見える位置へ寄る', () => {
    const s = setup()
    type(s, 'ArrowDown') // 何も選んでいないときは、最も上のノード
    expect(s.graph.getState().selection).toEqual([1])
    type(s, 'ArrowDown')
    expect(s.graph.getState().selection).toEqual([2])
    type(s, 'ArrowRight')
    expect(s.graph.getState().selection).toEqual([3])
    type(s, 'ArrowDown')
    expect(s.graph.getState().selection).toEqual([4])
    type(s, 'ArrowUp')
    expect(s.graph.getState().selection).toEqual([2])
    expect(s.graph.getState().pendingReveal).toBe(2)
  })

  it('移れない向きでは、選択を変えない', () => {
    const s = setup()
    s.graph.getState().select(1, true)
    type(s, 'ArrowUp')
    expect(s.graph.getState().selection).toEqual([1])
  })

  it('Esc で選択を外す', () => {
    const s = setup()
    s.graph.getState().select(1, true)
    type(s, 'Escape')
    expect(s.graph.getState().selection).toEqual([])
  })
})

describe('ノードの操作', () => {
  it('Enter で、選んだノードの入力欄へ移る。選んでいなければ何もしない', () => {
    const s = setup()
    expect(type(s, 'Enter')).toBe(false)
    s.graph.getState().select(4, true)
    type(s, 'Enter')
    expect(s.spies.focusNodeInput).toHaveBeenCalledWith(4)
  })

  it('e と Ctrl+t で、回答のあるノードを拡大する', () => {
    const s = setup()
    s.graph.getState().select(4, true)
    type(s, 'e')
    expect(s.graph.getState().enlarged).toBe(4)
    s.graph.getState().enlarge(null)
    type(s, 't', { ctrlKey: true })
    expect(s.graph.getState().enlarged).toBe(4)
  })

  it('n で、選んだ回答の子として、新しい下書きを作り、その入力欄へ移る', () => {
    const s = setup()
    s.graph.getState().select(4, true)
    type(s, 'n')
    const created = s.graph.getState().nodes.at(-1)
    expect(created).toMatchObject({ parents: [4], instruction: '', output: '' })
    expect(s.spies.focusAfterRender).toHaveBeenCalledWith(created?.id)
  })

  it('下書きは拡大も合流の起点も、子を作ることもできない', () => {
    const s = setup()
    const draft = s.graph.getState().branch([4], '')
    s.graph.getState().select(draft, true)
    expect(type(s, 'e')).toBe(false)
    expect(type(s, 'm')).toBe(false)
    expect(type(s, 'n')).toBe(false)
  })
})

describe('合流をキーだけで行う', () => {
  it('m で始め、矢印で移り、Space で選び、Enter で確定する', () => {
    const s = setup()
    s.graph.getState().select(2, true)
    type(s, 'm')
    expect(s.graph.getState().merge).toEqual({ origin: 2, sources: [2] })
    type(s, 'ArrowRight') // 3 へ
    type(s, ' ')
    expect(s.graph.getState().merge?.sources).toEqual([2, 3])
    type(s, ' ') // もう一度で外れる
    expect(s.graph.getState().merge?.sources).toEqual([2])
    type(s, ' ')
    type(s, 'Enter')
    const created = s.graph.getState().nodes.at(-1)
    expect(created?.parents).toEqual([2, 3])
    expect(s.graph.getState().merge).toBeNull()
  })

  it('選んでいる間は、Space が画面送りではなく選択に使われる', () => {
    const s = setup()
    s.graph.getState().select(2, true)
    type(s, 'm')
    type(s, ' ')
    expect(s.spies.pan).not.toHaveBeenCalled()
  })

  it('Esc で合流の選択を取り消す。取り消したあとの Esc は、選択を外す', () => {
    const s = setup()
    s.graph.getState().select(2, true)
    type(s, 'm')
    type(s, 'Escape')
    expect(s.graph.getState().merge).toBeNull()
    expect(s.graph.getState().selection).toEqual([2])
    type(s, 'Escape')
    expect(s.graph.getState().selection).toEqual([])
  })

  it('合流中は、Enter が入力欄への移動にならない', () => {
    const s = setup()
    s.graph.getState().select(2, true)
    type(s, 'm')
    type(s, 'Enter')
    expect(s.spies.focusNodeInput).not.toHaveBeenCalled()
  })
})

describe('入力欄', () => {
  it('入力中は、Esc だけが効き、入力欄から出る', () => {
    const s = setup()
    s.editing.value = true
    expect(type(s, 'j', {}, 'graph', true)).toBe(false)
    expect(type(s, 'Enter', {}, 'graph', true)).toBe(false)
    type(s, 'Escape', {}, 'graph', true)
    expect(s.spies.blur).toHaveBeenCalledOnce()
  })

  it('入力中でなければ、input.blur は選択の操作に回さない', () => {
    const s = setup()
    s.graph.getState().select(1, true)
    type(s, 'Escape')
    expect(s.spies.blur).not.toHaveBeenCalled()
    expect(s.graph.getState().selection).toEqual([])
  })
})

describe('拡大表示の読み進め（Codex の pager に倣う）', () => {
  it('j / k / 矢印で一行ずつ、PageUp / PageDown / Space で一画面ずつ動く', () => {
    const s = setup()
    type(s, 'j', {}, 'reader')
    type(s, 'ArrowUp', {}, 'reader')
    type(s, ' ', {}, 'reader')
    type(s, ' ', { shiftKey: true }, 'reader')
    expect(s.spies.scrollBy.mock.calls).toEqual([[48], [-48], [540], [-540]])
  })

  it('Ctrl+d / Ctrl+u は半画面、Home / End は先頭・末尾', () => {
    const s = setup()
    type(s, 'd', { ctrlKey: true }, 'reader')
    type(s, 'u', { ctrlKey: true }, 'reader')
    type(s, 'Home', {}, 'reader')
    type(s, 'G', { shiftKey: true }, 'reader')
    expect(s.spies.scrollBy.mock.calls).toEqual([[300], [-300]])
    expect(s.spies.scrollTo.mock.calls).toEqual([['top'], ['bottom']])
  })

  it('q・e・Ctrl+t で閉じる', () => {
    const s = setup()
    for (const [key, patch] of [
      ['q', {}],
      ['e', {}],
      ['t', { ctrlKey: true }]
    ] as const) {
      s.graph.getState().enlarge(4)
      type(s, key, patch, 'reader')
      expect(s.graph.getState().enlarged).toBeNull()
    }
  })

  it('拡大表示の間は、グラフの操作（画面を動かす）は効かない', () => {
    const s = setup()
    expect(type(s, 'h', {}, 'reader')).toBe(false)
    expect(s.spies.pan).not.toHaveBeenCalled()
  })
})

describe('キーの一覧（ガイド）', () => {
  it('? で開き、開いている間は ? か q で閉じる', () => {
    const s = setup()
    type(s, '?', { shiftKey: true })
    expect(s.spies.toggleGuide).toHaveBeenCalledOnce()
    type(s, 'q', {}, 'guide')
    type(s, '?', { shiftKey: true }, 'guide')
    expect(s.spies.closeGuide).toHaveBeenCalledTimes(2)
  })

  it('ガイドを開いている間は、グラフの操作は効かない', () => {
    const s = setup()
    expect(type(s, 'j', {}, 'guide')).toBe(false)
  })
})

describe('削除とつなぎを切る', () => {
  it('x・Delete・Backspace で、選んだ下書きを削除する', () => {
    for (const key of ['x', 'Delete', 'Backspace']) {
      const s = setup()
      const draft = s.graph.getState().branch([4], '')
      s.graph.getState().select(draft, true)
      type(s, key)
      expect(s.graph.getState().nodes.some((n) => n.id === draft)).toBe(false)
    }
  })

  it('回答済みのノードは、キーでは削除されない', () => {
    const s = setup()
    s.graph.getState().select(4, true)
    type(s, 'Delete')
    expect(s.graph.getState().nodes.some((n) => n.id === 4)).toBe(true)
  })

  it('何も選んでいなければ、削除のキーは何もしない', () => {
    const s = setup()
    expect(type(s, 'Delete')).toBe(false)
  })

  it('線を選んでいるときは、同じキーで線を切る（下書きは削除しない）', () => {
    const s = setup()
    const draft = s.graph.getState().dropWire(4, null, { x: 0, y: 0 })!.id
    s.graph.getState().connect(2, draft)
    s.graph.getState().selectEdge({ source: 2, target: draft })
    type(s, 'Delete')
    expect(s.graph.getState().nodes.find((n) => n.id === draft)?.parents).toEqual([4])
    expect(s.graph.getState().selectedEdge).toBeNull()
  })

  it('合流の選択中は、削除のキーが効かない', () => {
    const s = setup()
    const draft = s.graph.getState().branch([4], '')
    s.graph.getState().select(2, true)
    type(s, 'm')
    s.graph.getState().select(draft, true)
    type(s, 'Delete')
    expect(s.graph.getState().nodes.some((n) => n.id === draft)).toBe(true)
  })

  it('入力欄に文字を入力している間は、削除のキーを横取りしない', () => {
    const s = setup()
    const draft = s.graph.getState().branch([4], '')
    s.graph.getState().select(draft, true)
    s.editing.value = true
    expect(type(s, 'x', {}, 'graph', true)).toBe(false)
    expect(s.graph.getState().nodes.some((n) => n.id === draft)).toBe(true)
  })
})

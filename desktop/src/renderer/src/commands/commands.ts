import { moveSelection, type Direction } from '../domain/navigation'
import type { GraphNode } from '../domain/node'
import type { CommandContext } from './context'
import { formatCombo } from './keys'
import { createRegistry, type Command, type Registry } from './registry'

// 操作とキーの対応は、ここに集める。Codex CLI のキー割り当てを参考にしている
// （読み進めは pager、全文表示は Ctrl+T、ガイドは ?、移動は j / k）。
// 一覧（docs/tickets/01-shortcuts.md）は、この定義から作った表と一致していなければならない（テストで確認）。

const STEP = 120
const LARGE_STEP = 480
const LINE = 48

const state = (ctx: CommandContext): ReturnType<CommandContext['graph']['getState']> =>
  ctx.graph.getState()
const activeNode = (ctx: CommandContext): GraphNode | undefined => {
  const { nodes, selection } = state(ctx)
  return nodes.find((node) => node.id === selection.at(-1))
}
const merging = (ctx: CommandContext): boolean => state(ctx).merge !== null
const hasSelection = (ctx: CommandContext): boolean => state(ctx).selection.length > 0
const hasAnswer = (ctx: CommandContext): boolean => Boolean(activeNode(ctx)?.output)
const canStartMerge = (ctx: CommandContext): boolean => hasAnswer(ctx) && !merging(ctx)

const OTHER = '（Codex にない操作）'

function pan(
  id: string,
  title: string,
  keys: string[],
  dx: number,
  dy: number,
  reference = OTHER
): Command<CommandContext> {
  return {
    id,
    title,
    group: '表示',
    scope: 'graph',
    keys,
    reference,
    run: (ctx) => ctx.view.pan(dx, dy)
  }
}

function select(
  id: string,
  title: string,
  key: string,
  direction: Direction
): Command<CommandContext> {
  return {
    id,
    title,
    group: '選択',
    scope: 'graph',
    keys: [key],
    run: (ctx) => {
      const { nodes, selection, focusNode } = state(ctx)
      const next = moveSelection(nodes, selection.at(-1) ?? null, direction)
      if (next !== null) focusNode(next)
    }
  }
}

function scrollReader(
  id: string,
  title: string,
  keys: string[],
  reference: string,
  run: (ctx: CommandContext) => void
): Command<CommandContext> {
  return { id, title, group: '拡大表示', scope: 'reader', keys, reference, run }
}

export const commands: Command<CommandContext>[] = [
  // 合流の選択中は、同じキーでも、こちらを優先する。
  {
    id: 'merge.toggle',
    title: '選んだノードを参照元に加える・外す',
    group: '合流の選択中',
    scope: 'graph',
    keys: ['Space'],
    when: merging,
    condition: '合流の参照元を選んでいる間',
    run: (ctx) => {
      const node = activeNode(ctx)
      if (node?.output) state(ctx).toggleMergeSource(node.id)
    }
  },
  {
    id: 'merge.confirm',
    title: '選んだ回答を引き継ぐ',
    group: '合流の選択中',
    scope: 'graph',
    keys: ['Enter'],
    when: merging,
    condition: '合流の参照元を選んでいる間',
    reference: 'Codex: composer submit（Enter）',
    run: (ctx) => {
      state(ctx).confirmMerge()
    }
  },
  {
    id: 'input.blur',
    title: '入力欄から出る',
    group: '入力',
    scope: 'graph',
    keys: ['Escape'],
    allowInInput: true,
    when: (ctx) => ctx.editing(),
    condition: '文字を入力している間',
    reference: 'Codex: Esc',
    run: (ctx) => ctx.blur()
  },
  {
    id: 'merge.cancel',
    title: '選択を取り消す',
    group: '合流の選択中',
    scope: 'graph',
    keys: ['Escape'],
    when: merging,
    condition: '合流の参照元を選んでいる間',
    reference: 'Codex: list cancel（Esc）',
    run: (ctx) => state(ctx).cancelMerge()
  },
  {
    id: 'select.clear',
    title: '選択を外す',
    group: '選択',
    scope: 'graph',
    keys: ['Escape'],
    reference: 'Codex: Esc',
    run: (ctx) => state(ctx).clearSelection()
  },

  pan('view.panDown', '下へ動かす', ['j'], 0, -STEP, 'Codex pager: scroll_down（j）'),
  pan('view.panUp', '上へ動かす', ['k'], 0, STEP, 'Codex pager: scroll_up（k）'),
  pan('view.panLeft', '左へ動かす', ['h'], STEP, 0),
  pan('view.panRight', '右へ動かす', ['l'], -STEP, 0),
  pan('view.panDownLarge', '下へ大きく動かす', ['J'], 0, -LARGE_STEP),
  pan('view.panUpLarge', '上へ大きく動かす', ['K'], 0, LARGE_STEP),
  pan('view.panLeftLarge', '左へ大きく動かす', ['H'], LARGE_STEP, 0),
  pan('view.panRightLarge', '右へ大きく動かす', ['L'], -LARGE_STEP, 0),
  {
    id: 'view.pageDown',
    title: '一画面ぶん下へ動かす',
    group: '表示',
    scope: 'graph',
    keys: ['PageDown', 'Ctrl+f', 'Space'],
    reference: 'Codex pager: page_down（page-down、space、ctrl-f）',
    run: (ctx) => ctx.view.pan(0, -ctx.view.size().height * 0.9)
  },
  {
    id: 'view.pageUp',
    title: '一画面ぶん上へ動かす',
    group: '表示',
    scope: 'graph',
    keys: ['PageUp', 'Ctrl+b', 'Shift+Space'],
    reference: 'Codex pager: page_up（page-up、shift-space、ctrl-b）',
    run: (ctx) => ctx.view.pan(0, ctx.view.size().height * 0.9)
  },
  {
    id: 'view.halfDown',
    title: '半画面ぶん下へ動かす',
    group: '表示',
    scope: 'graph',
    keys: ['Ctrl+d'],
    reference: 'Codex pager: half_page_down（ctrl-d）',
    run: (ctx) => ctx.view.pan(0, -ctx.view.size().height / 2)
  },
  {
    id: 'view.halfUp',
    title: '半画面ぶん上へ動かす',
    group: '表示',
    scope: 'graph',
    keys: ['Ctrl+u'],
    reference: 'Codex pager: half_page_up（ctrl-u）',
    run: (ctx) => ctx.view.pan(0, ctx.view.size().height / 2)
  },
  {
    id: 'view.zoomIn',
    title: '拡大する',
    group: '表示',
    scope: 'graph',
    keys: ['+', '='],
    reference: OTHER,
    run: (ctx) => ctx.view.zoomBy(1.25)
  },
  {
    id: 'view.zoomOut',
    title: '縮小する',
    group: '表示',
    scope: 'graph',
    keys: ['-'],
    reference: OTHER,
    run: (ctx) => ctx.view.zoomBy(0.8)
  },
  {
    id: 'view.zoomReset',
    title: '倍率を 100% に戻す',
    group: '表示',
    scope: 'graph',
    keys: ['0'],
    reference: OTHER,
    run: (ctx) => ctx.view.zoomReset()
  },
  {
    id: 'view.fitAll',
    title: 'グラフ全体を表示する',
    group: '表示',
    scope: 'graph',
    keys: ['Home'],
    reference: 'Codex pager: jump_top（home）に近い',
    run: (ctx) => ctx.view.fit()
  },
  {
    id: 'view.fitSelection',
    title: '選んだノードを表示する',
    group: '表示',
    scope: 'graph',
    keys: ['.'],
    when: hasSelection,
    condition: 'ノードを選んでいるとき',
    reference: OTHER,
    run: (ctx) => ctx.view.fit(state(ctx).selection)
  },

  {
    id: 'edge.cut',
    title: '選んだつなぎ（線）を切る',
    group: '選択',
    scope: 'graph',
    keys: ['Delete', 'Backspace', 'x'],
    when: (ctx) => state(ctx).selectedEdge !== null,
    condition: '回答のない下書きに入る線を選んでいるとき',
    reference: OTHER,
    run: (ctx) => {
      const edge = state(ctx).selectedEdge
      if (edge) state(ctx).cutWire(edge.source, edge.target)
    }
  },
  {
    id: 'node.delete',
    title: '回答のない下書きを削除する',
    group: 'ノード',
    scope: 'graph',
    keys: ['Delete', 'Backspace', 'x'],
    when: (ctx) => !merging(ctx) && hasSelection(ctx),
    condition: '回答のない下書きを選んでいるとき',
    reference: OTHER,
    run: (ctx) => {
      state(ctx).deleteDrafts(state(ctx).selection)
    }
  },
  select('select.up', '参照元のノードへ移る', 'ArrowUp', 'up'),
  select('select.down', '子のノードへ移る', 'ArrowDown', 'down'),
  select('select.left', '同じ段の左のノードへ移る', 'ArrowLeft', 'left'),
  select('select.right', '同じ段の右のノードへ移る', 'ArrowRight', 'right'),

  {
    id: 'node.focusInput',
    title: '続きの指示を書く（入力欄へ）',
    group: 'ノード',
    scope: 'graph',
    keys: ['Enter'],
    when: hasSelection,
    condition: 'ノードを選んでいるとき',
    reference: 'Codex: composer（Enter で入力、送信）',
    run: (ctx) => {
      const node = activeNode(ctx)
      if (node) ctx.focusNodeInput(node.id)
    }
  },
  {
    id: 'node.expand',
    title: '拡大して読む・閉じる',
    group: 'ノード',
    scope: 'graph',
    keys: ['e', 'Ctrl+t'],
    when: hasAnswer,
    condition: '回答のあるノードを選んでいるとき',
    reference: 'Codex: open_transcript（ctrl-t）',
    run: (ctx) => {
      const node = activeNode(ctx)
      if (node) state(ctx).enlarge(node.id)
    }
  },
  {
    id: 'node.newChild',
    title: '新しい下書きのカードを、子として作る',
    group: 'ノード',
    scope: 'graph',
    keys: ['n'],
    when: canStartMerge,
    condition: '回答のあるノードを選んでいるとき',
    reference: OTHER,
    run: (ctx) => {
      const node = activeNode(ctx)
      if (!node) return
      ctx.focusAfterRender(state(ctx).branch([node.id], ''))
    }
  },
  {
    id: 'node.merge',
    title: '合流を始める（参照元を選ぶ）',
    group: 'ノード',
    scope: 'graph',
    keys: ['m'],
    when: canStartMerge,
    condition: '回答のあるノードを選んでいるとき',
    reference: OTHER,
    run: (ctx) => {
      const node = activeNode(ctx)
      if (node) state(ctx).startMerge(node.id)
    }
  },

  scrollReader(
    'reader.down',
    '一行下へ',
    ['j', 'ArrowDown'],
    'Codex pager: scroll_down（j、down）',
    (ctx) => ctx.reader.scrollBy(LINE)
  ),
  scrollReader(
    'reader.up',
    '一行上へ',
    ['k', 'ArrowUp'],
    'Codex pager: scroll_up（k、up）',
    (ctx) => ctx.reader.scrollBy(-LINE)
  ),
  scrollReader(
    'reader.pageDown',
    '一画面下へ',
    ['PageDown', 'Space', 'Ctrl+f'],
    'Codex pager: page_down（page-down、space、ctrl-f）',
    (ctx) => ctx.reader.scrollBy(ctx.reader.height() * 0.9)
  ),
  scrollReader(
    'reader.pageUp',
    '一画面上へ',
    ['PageUp', 'Shift+Space', 'Ctrl+b'],
    'Codex pager: page_up（page-up、shift-space、ctrl-b）',
    (ctx) => ctx.reader.scrollBy(-ctx.reader.height() * 0.9)
  ),
  scrollReader(
    'reader.halfDown',
    '半画面下へ',
    ['Ctrl+d'],
    'Codex pager: half_page_down（ctrl-d）',
    (ctx) => ctx.reader.scrollBy(ctx.reader.height() / 2)
  ),
  scrollReader(
    'reader.halfUp',
    '半画面上へ',
    ['Ctrl+u'],
    'Codex pager: half_page_up（ctrl-u）',
    (ctx) => ctx.reader.scrollBy(-ctx.reader.height() / 2)
  ),
  scrollReader('reader.top', '先頭へ', ['Home', 'g'], 'Codex pager: jump_top（home）', (ctx) =>
    ctx.reader.scrollTo('top')
  ),
  scrollReader('reader.bottom', '末尾へ', ['End', 'G'], 'Codex pager: jump_bottom（end）', (ctx) =>
    ctx.reader.scrollTo('bottom')
  ),
  scrollReader(
    'reader.close',
    '閉じてグラフに戻る',
    ['q', 'e', 'Ctrl+t'],
    'Codex pager: close（q）、close_transcript（ctrl-t）',
    (ctx) => state(ctx).enlarge(null)
  ),

  {
    id: 'guide.toggle',
    title: 'キーの一覧を開く',
    group: 'ガイド',
    scope: 'graph',
    keys: ['?'],
    reference: 'Codex: composer toggle_shortcuts（?）',
    run: (ctx) => ctx.guide.toggle()
  },
  {
    id: 'guide.close',
    title: 'キーの一覧を閉じる',
    group: 'ガイド',
    scope: 'guide',
    keys: ['?', 'q'],
    reference: 'Codex: Esc / q で閉じる',
    run: (ctx) => ctx.guide.close()
  }
]

export const registry: Registry<CommandContext> = createRegistry(commands)

// 一覧に出すグループの順。
const GROUP_ORDER = ['表示', '選択', 'ノード', '入力', '合流の選択中', '拡大表示', 'ガイド']

// 操作とキーの一覧を、Markdown の表にする。docs/tickets/01-shortcuts.md に載せる表の元。
export function shortcutTable(source: Command<CommandContext>[] = commands): string {
  const rank = (group: string): number => {
    const index = GROUP_ORDER.indexOf(group)
    return index === -1 ? GROUP_ORDER.length : index
  }
  const rows = [...source]
    .sort((a, b) => rank(a.group) - rank(b.group))
    .map((command) => {
      const keys = command.keys.map((key) => `\`${formatCombo(key)}\``).join('、')
      return `| ${command.group} | ${command.title} | ${keys} | ${command.condition ?? ''} | ${
        command.reference ?? ''
      } |`
    })
  return [
    '| グループ | 操作 | キー | 条件 | 参考（Codex CLI） |',
    '| --- | --- | --- | --- | --- |',
    ...rows
  ].join('\n')
}

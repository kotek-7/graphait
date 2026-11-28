// キーの書き方: 修飾キーを + でつなぎ、最後にキー名を書く。例: 'h'、'Ctrl+t'、'Shift+Space'、'PageDown'。
// キー名は KeyboardEvent.key に合わせる。Space だけは、' ' の代わりに 'Space' と書く。

export interface KeyCombo {
  key: string
  ctrl: boolean
  shift: boolean
  alt: boolean
  meta: boolean
}

export interface KeyEventLike {
  key: string
  ctrlKey: boolean
  shiftKey: boolean
  altKey: boolean
  metaKey: boolean
}

const MODIFIER = /^(Ctrl|Shift|Alt|Meta)\+(.+)$/

export function parseCombo(spec: string): KeyCombo {
  const combo: KeyCombo = { key: '', ctrl: false, shift: false, alt: false, meta: false }
  let rest = spec
  for (let match = MODIFIER.exec(rest); match; match = MODIFIER.exec(rest)) {
    combo[match[1].toLowerCase() as 'ctrl' | 'shift' | 'alt' | 'meta'] = true
    rest = match[2]
  }
  combo.key = rest === 'Space' ? ' ' : rest
  return combo
}

// 文字を一つ打つキー（空白以外）は、Shift を押したかどうかを問わない。
// 大文字と小文字は、KeyboardEvent.key の違いで区別する。「+」や「?」は Shift の有無が配列で変わるため。
export function matchCombo(event: KeyEventLike, combo: KeyCombo): boolean {
  if (event.ctrlKey !== combo.ctrl || event.altKey !== combo.alt || event.metaKey !== combo.meta) {
    return false
  }
  const typesCharacter = combo.key.length === 1 && combo.key !== ' '
  if (!typesCharacter && event.shiftKey !== combo.shift) return false
  return event.key === combo.key
}

const LABEL: Record<string, string> = {
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
  Escape: 'Esc',
  ' ': 'Space'
}

// 画面や文書に出す表記。
export function formatCombo(spec: string): string {
  const combo = parseCombo(spec)
  return [
    combo.ctrl && 'Ctrl',
    combo.alt && 'Alt',
    combo.meta && 'Meta',
    combo.shift && 'Shift',
    LABEL[combo.key] ?? combo.key
  ]
    .filter(Boolean)
    .join('+')
}

import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { shortcutTable } from './commands'

const document = fileURLToPath(
  new URL('../../../../../docs/tickets/01-shortcuts.md', import.meta.url)
)
const START = '<!-- shortcuts:start -->'
const END = '<!-- shortcuts:end -->'

function section(text: string): { before: string; table: string; after: string } {
  const start = text.indexOf(START)
  const end = text.indexOf(END)
  if (start === -1 || end === -1) throw new Error('一覧の目印が見つかりません。')
  return {
    before: text.slice(0, start + START.length),
    table: text.slice(start + START.length, end).trim(),
    after: text.slice(end)
  }
}

describe('docs/tickets/01-shortcuts.md', () => {
  it('ショートカット一覧は、登録されたコマンドから作った表と一致している', () => {
    const text = readFileSync(document, 'utf8')
    const { before, table, after } = section(text)
    const expected = shortcutTable()

    // `pnpm docs:shortcuts` で、文書の表を、登録内容から作り直す。
    if (process.env.UPDATE_SHORTCUT_DOCS === '1') {
      writeFileSync(document, `${before}\n\n${expected}\n\n${after}`)
      return
    }
    expect(table).toBe(expected)
  })
})

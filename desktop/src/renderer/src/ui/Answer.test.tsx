import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Answer } from './Answer'

const html = (source: string): string =>
  renderToStaticMarkup(<Answer source={source} label="AI の回答" />)

describe('Answer', () => {
  it('見出し・リスト・強調を構造のまま描画する', () => {
    const out = html('## 見出し\n\n1. **一つ目**\n2. 二つ目\n\n- 箇条書き')
    expect(out).toContain('<h2>見出し</h2>')
    expect(out).toContain('<ol>')
    expect(out).toContain('<strong>一つ目</strong>')
    expect(out).toContain('<ul>')
  })

  it('コードブロックに言語名とコピーボタンを付ける', () => {
    const out = html('```ts\nconst a = 1\n```')
    expect(out).toContain('<span>ts</span>')
    expect(out).toContain('aria-label="コードをコピー"')
    expect(out).toContain('const a = 1')
  })

  it('表を横にスクロールできる枠で包む', () => {
    const out = html('| a | b |\n| - | - |\n| 1 | 2 |')
    expect(out).toContain('overflow-x-auto')
    expect(out).toContain('<table')
  })

  it('リンクは外部で開き、referrer を渡さない', () => {
    const out = html('[docs](https://example.com)')
    expect(out).toContain('target="_blank"')
    expect(out).toContain('rel="noopener noreferrer"')
  })

  it('画像は描画しない', () => {
    expect(html('![alt](https://example.com/a.png)')).not.toContain('<img')
  })

  it('生の HTML は描画しない', () => {
    const out = html('<script>alert(1)</script><b onclick="x()">太字</b>')
    // 要素としては出ず、文字としてエスケープされる。
    expect(out).not.toContain('<script')
    expect(out).not.toContain('<b ')
  })

  it('読み上げ用の名前を付ける', () => {
    expect(html('本文')).toContain('aria-label="AI の回答"')
  })
})

import { describe, expect, it } from 'vitest'
import { formatCombo, matchCombo, parseCombo, type KeyEventLike } from './keys'

const press = (key: string, patch: Partial<KeyEventLike> = {}): KeyEventLike => ({
  key,
  ctrlKey: false,
  shiftKey: false,
  altKey: false,
  metaKey: false,
  ...patch
})

describe('parseCombo', () => {
  it('修飾キーとキー名に分ける', () => {
    expect(parseCombo('Ctrl+Shift+t')).toEqual({
      key: 't',
      ctrl: true,
      shift: true,
      alt: false,
      meta: false
    })
  })

  it('Space は空白のキーとして読む', () => {
    expect(parseCombo('Shift+Space')).toMatchObject({ key: ' ', shift: true })
  })

  it('「+」そのものを、キーとして書ける', () => {
    expect(parseCombo('+').key).toBe('+')
    expect(parseCombo('Ctrl++')).toMatchObject({ key: '+', ctrl: true })
  })
})

describe('matchCombo', () => {
  it('修飾キーが過不足なく一致したときだけ当たる', () => {
    expect(matchCombo(press('t', { ctrlKey: true }), parseCombo('Ctrl+t'))).toBe(true)
    expect(matchCombo(press('t'), parseCombo('Ctrl+t'))).toBe(false)
    expect(matchCombo(press('t', { ctrlKey: true, altKey: true }), parseCombo('Ctrl+t'))).toBe(
      false
    )
  })

  it('大文字と小文字は区別する', () => {
    expect(matchCombo(press('G', { shiftKey: true }), parseCombo('G'))).toBe(true)
    expect(matchCombo(press('g'), parseCombo('G'))).toBe(false)
    expect(matchCombo(press('G', { shiftKey: true }), parseCombo('g'))).toBe(false)
  })

  it('記号のキーは、Shift の有無を問わない', () => {
    expect(matchCombo(press('?', { shiftKey: true }), parseCombo('?'))).toBe(true)
    expect(matchCombo(press('+', { shiftKey: true }), parseCombo('+'))).toBe(true)
    expect(matchCombo(press('+'), parseCombo('+'))).toBe(true)
  })

  it('矢印などの名前つきのキーは、Shift の有無を区別する', () => {
    expect(matchCombo(press('ArrowUp'), parseCombo('ArrowUp'))).toBe(true)
    expect(matchCombo(press('ArrowUp', { shiftKey: true }), parseCombo('ArrowUp'))).toBe(false)
  })

  it('Space と Shift+Space を区別する', () => {
    expect(matchCombo(press(' '), parseCombo('Space'))).toBe(true)
    expect(matchCombo(press(' ', { shiftKey: true }), parseCombo('Space'))).toBe(false)
    expect(matchCombo(press(' ', { shiftKey: true }), parseCombo('Shift+Space'))).toBe(true)
  })
})

describe('formatCombo', () => {
  it('画面に出す表記にする', () => {
    expect(formatCombo('ArrowUp')).toBe('↑')
    expect(formatCombo('Escape')).toBe('Esc')
    expect(formatCombo('Shift+Space')).toBe('Shift+Space')
    expect(formatCombo('Ctrl+t')).toBe('Ctrl+t')
    expect(formatCombo('G')).toBe('G')
  })
})

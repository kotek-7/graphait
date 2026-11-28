import { describe, expect, it } from 'vitest'
import { wheelAction, type WheelInput } from './wheel'

const input = (patch: Partial<WheelInput> = {}): WheelInput => ({
  deltaX: 0,
  deltaY: 0,
  deltaMode: 0,
  ctrlKey: false,
  shiftKey: false,
  ...patch
})

describe('wheelAction: マウス', () => {
  it('ホイールでズームする。奥へ回すと縮小、手前へ回すと拡大', () => {
    const down = wheelAction('mouse', input({ deltaY: 100 }), 800)
    const up = wheelAction('mouse', input({ deltaY: -100 }), 800)
    expect(down).toEqual({ type: 'zoom', factor: Math.exp(-0.15) })
    expect(up).toEqual({ type: 'zoom', factor: Math.exp(0.15) })
  })

  it('Ctrl＋ホイールで左右に移動する', () => {
    expect(wheelAction('mouse', input({ deltaY: 100, ctrlKey: true }), 800)).toEqual({
      type: 'pan',
      dx: -100,
      dy: 0
    })
  })

  it('Shift＋ホイールで上下に移動する', () => {
    expect(wheelAction('mouse', input({ deltaY: 100, shiftKey: true }), 800)).toEqual({
      type: 'pan',
      dx: 0,
      dy: -100
    })
  })

  it('Shift を押した横ホイールも、上下の移動として扱う', () => {
    expect(wheelAction('mouse', input({ deltaX: 60, shiftKey: true }), 800)).toEqual({
      type: 'pan',
      dx: 0,
      dy: -60
    })
  })

  it('動きがなければ何もしない', () => {
    expect(wheelAction('mouse', input(), 800)).toBeNull()
  })

  it('行単位は 16 倍、ページ単位は画面の高さ倍にする', () => {
    expect(wheelAction('mouse', input({ deltaY: 3, deltaMode: 1, ctrlKey: true }), 800)).toEqual({
      type: 'pan',
      dx: -48,
      dy: 0
    })
    expect(wheelAction('mouse', input({ deltaY: 1, deltaMode: 2, shiftKey: true }), 800)).toEqual({
      type: 'pan',
      dx: 0,
      dy: -800
    })
  })
})

describe('wheelAction: トラックパッド', () => {
  it('二本指スクロールで移動する', () => {
    expect(wheelAction('trackpad', input({ deltaX: 12, deltaY: -5 }), 800)).toEqual({
      type: 'pan',
      dx: -12,
      dy: 5
    })
  })

  it('ピンチ（Ctrl 付きのホイール）でズームする', () => {
    expect(wheelAction('trackpad', input({ deltaY: -4, ctrlKey: true }), 800)).toEqual({
      type: 'zoom',
      factor: Math.exp(0.04)
    })
  })

  it('Shift を押しても、二本指スクロールは上下の移動になる', () => {
    expect(wheelAction('trackpad', input({ deltaY: 20, shiftKey: true }), 800)).toEqual({
      type: 'pan',
      dx: 0,
      dy: -20
    })
  })
})

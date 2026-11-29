import { describe, expect, it } from 'vitest'
import { cardOwnsWheel, isScrollable } from './cardScroll'

const tall = { scrollHeight: 900, clientHeight: 320 }
const fits = { scrollHeight: 320, clientHeight: 320 }
const wheel = (
  patch: Partial<Parameters<typeof cardOwnsWheel>[1]> = {}
): Parameters<typeof cardOwnsWheel>[1] => ({
  deltaX: 0,
  deltaY: 80,
  ctrlKey: false,
  shiftKey: false,
  ...patch
})

describe('isScrollable', () => {
  it('本文が枠より高いときだけ、スクロールできる', () => {
    expect(isScrollable(tall)).toBe(true)
    expect(isScrollable(fits)).toBe(false)
  })

  it('小数の丸め（1px 以下の差）では、スクロールできるとしない', () => {
    expect(isScrollable({ scrollHeight: 321, clientHeight: 320 })).toBe(false)
    expect(isScrollable({ scrollHeight: 322, clientHeight: 320 })).toBe(true)
  })
})

describe('cardOwnsWheel', () => {
  it('スクロールできる本文の上で、上下に動かすと、本文に使う', () => {
    expect(cardOwnsWheel(tall, wheel())).toBe(true)
    expect(cardOwnsWheel(tall, wheel({ deltaY: -80 }))).toBe(true)
  })

  it('本文が枠に収まっているなら、グラフを動かす', () => {
    expect(cardOwnsWheel(fits, wheel())).toBe(false)
  })

  it('横の動きが主なときは、グラフを動かす', () => {
    expect(cardOwnsWheel(tall, wheel({ deltaX: 100, deltaY: 20 }))).toBe(false)
  })

  it('縦と横が同じ大きさなら、本文に使う', () => {
    expect(cardOwnsWheel(tall, wheel({ deltaX: 50, deltaY: 50 }))).toBe(true)
  })

  it('Ctrl（ピンチ）や Shift を押しているときは、グラフの操作を優先する', () => {
    expect(cardOwnsWheel(tall, wheel({ ctrlKey: true }))).toBe(false)
    expect(cardOwnsWheel(tall, wheel({ shiftKey: true }))).toBe(false)
  })

  it('縦の動きがなければ、何もしない', () => {
    expect(cardOwnsWheel(tall, wheel({ deltaY: 0 }))).toBe(false)
  })
})

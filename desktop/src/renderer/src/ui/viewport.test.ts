import { describe, expect, it } from 'vitest'
import { revealViewport } from './viewport'

const screen = { width: 1000, height: 800 }
const box = { x: 100, y: 100, width: 200, height: 150 }

describe('revealViewport', () => {
  it('すでに見えていれば動かさない', () => {
    expect(revealViewport({ x: 0, y: 0, zoom: 1 }, box, screen)).toEqual({ x: 0, y: 0, zoom: 1 })
  })

  it('下にはみ出していれば、下端に余白を残して上へ動かす', () => {
    const below = { ...box, y: 900 }
    expect(revealViewport({ x: 0, y: 0, zoom: 1 }, below, screen).y).toBe(800 - 16 - 900 - 150)
  })

  it('上にはみ出していれば、上端に余白を残して動かす', () => {
    expect(revealViewport({ x: 0, y: -300, zoom: 1 }, box, screen).y).toBe(-300 + (16 - -200))
  })

  it('画面より大きければ、先頭を余白に合わせる', () => {
    const tall = { ...box, y: 0, height: 2000 }
    expect(revealViewport({ x: 0, y: 500, zoom: 1 }, tall, screen).y).toBe(500 + (16 - 500))
  })

  it('倍率を保つ', () => {
    expect(revealViewport({ x: 0, y: 0, zoom: 0.5 }, { ...box, y: 3000 }, screen).zoom).toBe(0.5)
  })
})

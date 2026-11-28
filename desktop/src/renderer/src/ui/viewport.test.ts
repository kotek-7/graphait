import { describe, expect, it } from 'vitest'
import { MAX_ZOOM, MIN_ZOOM, revealViewport, zoomAt } from './viewport'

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

describe('zoomAt', () => {
  it('指した位置のグラフ上の点を、画面上で動かさない', () => {
    const viewport = { x: 40, y: 30, zoom: 1 }
    const point = { x: 300, y: 200 }
    const next = zoomAt(viewport, 2, point)
    const before = {
      x: (point.x - viewport.x) / viewport.zoom,
      y: (point.y - viewport.y) / viewport.zoom
    }
    const after = { x: (point.x - next.x) / next.zoom, y: (point.y - next.y) / next.zoom }
    expect(next.zoom).toBe(2)
    expect(after.x).toBeCloseTo(before.x)
    expect(after.y).toBeCloseTo(before.y)
  })

  it('倍率は範囲内に収め、限界では位置も動かさない', () => {
    expect(zoomAt({ x: 0, y: 0, zoom: MAX_ZOOM }, 3, { x: 10, y: 10 })).toEqual({
      x: 0,
      y: 0,
      zoom: MAX_ZOOM
    })
    expect(zoomAt({ x: 5, y: 5, zoom: 0.25 }, 0.1, { x: 10, y: 10 }).zoom).toBe(MIN_ZOOM)
  })
})

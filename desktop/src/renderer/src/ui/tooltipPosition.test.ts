import { describe, expect, it } from 'vitest'
import { tooltipPosition } from './tooltipPosition'

const viewport = { width: 1000, height: 800 }
const tip = { width: 100, height: 24 }

describe('tooltipPosition', () => {
  it('ボタンの真上に、中央をそろえて出す', () => {
    const anchor = { left: 400, top: 300, width: 40, height: 30 }
    expect(tooltipPosition(anchor, tip, viewport, 'top')).toEqual({ left: 370, top: 268 })
  })

  it('下を指定すると、ボタンの真下に出す', () => {
    const anchor = { left: 400, top: 300, width: 40, height: 30 }
    expect(tooltipPosition(anchor, tip, viewport, 'bottom')).toEqual({ left: 370, top: 338 })
  })

  it('右の端では、画面の内側へ寄せる', () => {
    const anchor = { left: 960, top: 300, width: 30, height: 30 }
    expect(tooltipPosition(anchor, tip, viewport, 'top').left).toBe(892)
  })

  it('左の端でも、画面の内側へ寄せる', () => {
    const anchor = { left: 0, top: 300, width: 20, height: 30 }
    expect(tooltipPosition(anchor, tip, viewport, 'top').left).toBe(8)
  })

  it('上に収まらないときは、下に出す', () => {
    const anchor = { left: 400, top: 10, width: 40, height: 30 }
    expect(tooltipPosition(anchor, tip, viewport, 'top').top).toBe(48)
  })

  it('下に収まらないときは、上に出す', () => {
    const anchor = { left: 400, top: 770, width: 40, height: 30 }
    expect(tooltipPosition(anchor, tip, viewport, 'bottom').top).toBe(738)
  })
})

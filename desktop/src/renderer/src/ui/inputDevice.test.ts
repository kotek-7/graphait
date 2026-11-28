import { describe, expect, it } from 'vitest'
import { createDeviceDetector } from './inputDevice'

const wheel = (
  timeStamp: number,
  deltaY: number,
  patch: { deltaX?: number; deltaMode?: number } = {}
): { deltaX: number; deltaY: number; deltaMode: number; timeStamp: number } => ({
  deltaX: 0,
  deltaMode: 0,
  timeStamp,
  deltaY,
  ...patch
})

describe('createDeviceDetector', () => {
  it('100 や 120 の決まった刻みで横の動きがなければ、マウスと判定する', () => {
    expect(createDeviceDetector().detect(wheel(0, 100))).toBe('mouse')
    expect(createDeviceDetector().detect(wheel(0, -120))).toBe('mouse')
  })

  it('細かく連続した値は、トラックパッドと判定する', () => {
    expect(createDeviceDetector().detect(wheel(0, 3.5))).toBe('trackpad')
    expect(createDeviceDetector().detect(wheel(0, 100.5))).toBe('trackpad')
  })

  it('横の動きがあれば、刻みの値でもトラックパッドと判定する', () => {
    expect(createDeviceDetector().detect(wheel(0, 100, { deltaX: 4 }))).toBe('trackpad')
  })

  it('行単位・ページ単位の入力は、マウスと判定する', () => {
    expect(createDeviceDetector().detect(wheel(0, 3, { deltaMode: 1 }))).toBe('mouse')
    expect(createDeviceDetector().detect(wheel(0, 1, { deltaMode: 2 }))).toBe('mouse')
  })

  it('一連の入力の途中では、最初の判定を保つ', () => {
    const detector = createDeviceDetector()
    expect(detector.detect(wheel(0, 3.5))).toBe('trackpad')
    // 慣性の途中でたまたま刻みと同じ値になっても、判定は変わらない。
    expect(detector.detect(wheel(16, 100))).toBe('trackpad')
    expect(detector.detect(wheel(32, 120))).toBe('trackpad')
  })

  it('入力が途切れたあとは、改めて判定する', () => {
    const detector = createDeviceDetector()
    expect(detector.detect(wheel(0, 3.5))).toBe('trackpad')
    expect(detector.detect(wheel(500, 100))).toBe('mouse')
  })

  it('入力が続いている間は、途切れずに同じ機器と扱う', () => {
    const detector = createDeviceDetector()
    expect(detector.detect(wheel(0, 100))).toBe('mouse')
    for (let t = 100; t <= 1000; t += 100) expect(detector.detect(wheel(t, 3.5))).toBe('mouse')
  })
})

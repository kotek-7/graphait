import type { InputDevice } from './inputDevice'

export interface WheelInput {
  deltaX: number
  deltaY: number
  deltaMode: number
  ctrlKey: boolean
  shiftKey: boolean
}

export type WheelAction = { type: 'zoom'; factor: number } | { type: 'pan'; dx: number; dy: number }

// 行・ページ単位の入力を、ピクセルに直す倍率。
function pixelUnit(deltaMode: number, pageHeight: number): number {
  if (deltaMode === 1) return 16
  if (deltaMode === 2) return pageHeight
  return 1
}

// ホイールの入力を、視点の操作に直す（Blender のノードエディターの操作に倣う）。
// - マウス: ホイールでズーム、Ctrl＋ホイールで左右、Shift＋ホイールで上下に移動
// - トラックパッド: 二本指スクロールで移動、ピンチ（Ctrl 付きのホイール）でズーム
export function wheelAction(
  device: InputDevice,
  input: WheelInput,
  pageHeight: number
): WheelAction | null {
  const unit = pixelUnit(input.deltaMode, pageHeight)
  const { deltaX, deltaY, ctrlKey, shiftKey } = input

  if (device === 'trackpad' && ctrlKey) {
    return { type: 'zoom', factor: Math.exp(-deltaY * unit * 0.01) }
  }
  if (ctrlKey) return { type: 'pan', dx: -(deltaY || deltaX) * unit, dy: 0 }
  if (shiftKey) return { type: 'pan', dx: 0, dy: -(deltaY || deltaX) * unit }
  if (device === 'trackpad') return { type: 'pan', dx: -deltaX * unit, dy: -deltaY * unit }
  if (!deltaY) return null
  return { type: 'zoom', factor: Math.exp(-deltaY * unit * 0.0015) }
}

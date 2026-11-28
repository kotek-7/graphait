export type InputDevice = 'mouse' | 'trackpad'

export interface WheelSample {
  deltaX: number
  deltaY: number
  deltaMode: number
  timeStamp: number
}

// 同じ一連の操作とみなす、ホイールの入力どうしの間隔（ミリ秒）。
const SAME_GESTURE_MS = 220
// マウスのホイールが一刻みで返す値。
const MOUSE_NOTCHES = [100, 120]

// ホイールの値から、マウスかトラックパッドかを見分ける。WheelEvent に機器の識別子はない。
// マウスは、行・ページ単位か、横の動きがない決まった刻みの値を返す。トラックパッドは、
// 細かく連続した値を返し、指を離したあとも慣性で続く。慣性の途中で値が刻みに近づいても
// 判定が揺れないよう、一連の入力は、最初の判定を保つ。
export function createDeviceDetector(): { detect: (sample: WheelSample) => InputDevice } {
  let lastTime = -Infinity
  let device: InputDevice = 'trackpad'

  return {
    detect: ({ deltaX, deltaY, deltaMode, timeStamp }) => {
      if (timeStamp - lastTime > SAME_GESTURE_MS) {
        const discrete =
          deltaMode !== 0 || (deltaX === 0 && MOUSE_NOTCHES.includes(Math.abs(deltaY)))
        device = discrete ? 'mouse' : 'trackpad'
      }
      lastTime = timeStamp
      return device
    }
  }
}

import { create } from 'zustand'
import type { NodeId } from '../domain/node'

// 出力ソケットから線を引いている間の、画面の状態。保存しない。
export interface Wire {
  source: NodeId
  // いまポインターが乗っているカード。空白なら null。
  target: NodeId | null
  // 落としたときに起きること。落とせない場所なら null。
  kind: 'new' | 'merge' | 'connect' | null
}

export const useWireStore = create<{
  wire: Wire | null
  set: (wire: Wire | null) => void
}>()((set) => ({
  wire: null,
  set: (wire) => set({ wire })
}))

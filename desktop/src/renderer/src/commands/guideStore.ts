import { create } from 'zustand'

// キーの一覧（ガイド）を開いているか。Space には属さない画面の状態。
export const useGuideStore = create<{
  open: boolean
  toggle: () => void
  close: () => void
}>()((set) => ({
  open: false,
  toggle: () => set((state) => ({ open: !state.open })),
  close: () => set({ open: false })
}))

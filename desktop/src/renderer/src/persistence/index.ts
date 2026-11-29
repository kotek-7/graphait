import { createContext, useContext, type Context } from 'react'
import { useStore } from 'zustand'
import { spaceApi } from '../api'
import { createGraphStore, type GraphState } from '../store/graphStore'
import { attachPersistence } from './attach'
import { createWriteQueue } from './writeQueue'

export async function openSpace(id: string): Promise<SpaceSession> {
  const saved = await window.spaces.load(id)
  const queue = createWriteQueue({ apply: (changes) => window.spaces.apply(id, changes) })
  const store = createGraphStore(saved.nodes, spaceApi(id, queue))
  store.setState({ needsLayout: saved.needsLayout })
  attachPersistence(store, queue)
  return { id, store, queue, imports: new Set() }
}

export interface SpaceSession {
  imports: Set<Promise<void>>
  id: string
  store: ReturnType<typeof createGraphStore>
  queue: ReturnType<typeof createWriteQueue>
}
// HMR では Provider と利用側が別々に更新されるため、同じ Context を引き継ぐ。
type SpaceContextType = Context<SpaceSession | null>
const hot = import.meta.hot
export const SpaceContext: SpaceContextType =
  (hot?.data.spaceContext as SpaceContextType | undefined) ??
  createContext<SpaceSession | null>(null)
if (hot) hot.data.spaceContext = SpaceContext

export function useSpace(): SpaceSession {
  const session = useContext(SpaceContext)
  if (!session) throw new Error('Space を開いていません。')
  return session
}
export function useGraphStore<T>(select: (state: GraphState) => T): T {
  return useStore(useSpace().store, select)
}

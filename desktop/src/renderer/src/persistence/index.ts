import { useGraphStore } from '../store/graphStore'
import { attachPersistence } from './attach'
import { createMemoryRepository } from './memoryRepository'
import { createWriteQueue } from './writeQueue'

// SQLite の実装ができたら、ここを差し替える。画面側は GraphRepository しか知らない。
const repository = createMemoryRepository()

export const writeQueue = createWriteQueue(repository)

// 保存済みのグラフを読み込み、以降の変更を裏で書き込む。画面を出す前に一度だけ呼ぶ。
export async function startPersistence(): Promise<void> {
  const store = useGraphStore
  let saved
  try {
    saved = await repository.load()
  } catch (error) {
    // 読めないときに初期状態を書くと、保存済みのデータを上書きしてしまう。
    console.error('保存済みのグラフを読み込めませんでした。保存は行いません。', error)
    return
  }

  if (saved) {
    store.getState().hydrate(saved)
  } else {
    // 初回は、いまの初期状態（デモ）を保存先に作る。
    for (const node of store.getState().nodes) writeQueue.enqueue({ type: 'upsert-node', node })
  }
  attachPersistence(store, writeQueue)

  // 閉じる直前に、溜まっている変更を書き出す。
  window.addEventListener('pagehide', () => void writeQueue.flush())
}

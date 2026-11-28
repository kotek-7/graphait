import type { GraphNode, NodeId } from '../domain/node'

// 保存先に伝える変更。ノードの追加と内容の変更は upsert、座標だけの変更は move にして、
// ドラッグのように頻繁な更新を小さく保つ。
export type Change =
  | { type: 'upsert-node'; node: GraphNode }
  | { type: 'move-nodes'; positions: { id: NodeId; x: number; y: number }[] }
  | { type: 'remove-nodes'; ids: NodeId[] }

// 保存先の窓口。SQLite（Electron の main）でも、サーバーの API でも、この形で差し替える。
export interface GraphRepository {
  // 保存済みのノード。まだ何も保存していなければ null。
  load: () => Promise<GraphNode[] | null>
  // 変更を渡された順に適用する。途中で失敗したら reject する。
  apply: (changes: Change[]) => Promise<void>
}

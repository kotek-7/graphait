import type { NodeId } from '../domain/node'
import type { GraphState } from '../store/graphStore'

// コマンドが画面や状態へ働きかけるための窓口。実際の実装は Shortcuts.tsx にあり、テストでは偽物に替える。
export interface CommandContext {
  graph: { getState: () => GraphState }
  view: {
    // 画面上で内容を動かす量（ピクセル）。x が正なら内容は右へ、y が正なら下へ動く。
    pan: (dx: number, dy: number) => void
    zoomBy: (factor: number) => void
    zoomReset: () => void
    // ids を省くと、全体を表示する。
    fit: (ids?: NodeId[]) => void
    size: () => { width: number; height: number }
  }
  // 拡大表示の読み進め。
  reader: {
    scrollBy: (pixels: number) => void
    scrollTo: (edge: 'top' | 'bottom') => void
    height: () => number
  }
  guide: { toggle: () => void; close: () => void }
  // ノードの入力欄にフォーカスを移す。移せたら true。
  focusNodeInput: (id: NodeId) => boolean
  // 新しく足したノードの入力欄へ、描画されたあとでフォーカスを移す。
  focusAfterRender: (id: NodeId) => void
  // 文字を入力している最中か。
  editing: () => boolean
  blur: () => void
}

import type { ContextItem, Turn } from '../domain/conversation'

export interface GenerateInput {
  instruction: string
  // 親から子の順の履歴と、明示的に選ばれた回答の再掲。generationContext の結果をそのまま渡す。
  context: ContextItem[]
}

export interface ArtifactInput {
  // 対象ノードまでの履歴。最後が対象ノード。conversationPath の結果をそのまま渡す。
  context: Turn[]
}

export interface GenerateOutput {
  output: string
}

// 画面からバックエンドへ頼む窓口。Electron では preload 経由で Codex CLI を呼び出す。
// 失敗したときは、利用者に見せてよい日本語の message を持つ Error で reject する。
export interface GraphaitApi {
  generate: (input: GenerateInput) => Promise<GenerateOutput>
  createArtifact: (input: ArtifactInput) => Promise<GenerateOutput>
}

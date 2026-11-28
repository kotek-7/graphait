import type { CodexTurn } from '../domain/node'
import type { Mention, Turn } from '../domain/conversation'

export type GenerationContext = (Turn & { codex?: CodexTurn }) | Mention

export interface GenerateInput {
  instruction: string
  parent?: CodexTurn
  // 親のスレッドに含まれない履歴と、明示的に選んだ祖先への言及。
  context: GenerationContext[]
}

export interface ArtifactInput {
  parent?: CodexTurn
  // Codex のターンを持たない旧ノードでは、対象までの会話を渡す。
  context: Turn[]
}

export interface GenerateOutput {
  codex?: CodexTurn
  output: string
}

// 画面からバックエンドへ頼む窓口。Electron では preload 経由で Codex CLI を呼び出す。
// 失敗したときは、利用者に見せてよい日本語の message を持つ Error で reject する。
export interface GraphaitApi {
  generate: (input: GenerateInput) => Promise<GenerateOutput>
  createArtifact: (input: ArtifactInput) => Promise<GenerateOutput>
}

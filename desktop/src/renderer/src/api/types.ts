import type { AgentCheckpoint, NodeId } from '../domain/node'
import type { Mention, Turn } from '../domain/conversation'

export type GenerationContext = (Turn & { checkpoint?: AgentCheckpoint }) | Mention

export interface ArtifactInput {
  // 回答では親を選択順に、文書では対象ノードを一件だけ指定する。
  sourceIds?: NodeId[]
  context: GenerationContext[]
}

export interface GenerateInput extends ArtifactInput {
  instruction: string
}

export interface GenerateOutput {
  checkpoint?: AgentCheckpoint
  output: string
}

// 画面からバックエンドへ頼む窓口。Space に選んだエージェントを preload 経由で呼ぶ。
// 失敗したときは、利用者に見せてよい日本語の message を持つ Error で reject する。
export interface GraphaitApi {
  generate: (input: GenerateInput) => Promise<GenerateOutput>
  createArtifact: (input: ArtifactInput) => Promise<{ output: string }>
}

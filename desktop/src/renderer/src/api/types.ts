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
  checkpoint: AgentCheckpoint
  output: string
}

export interface ArtifactOutput {
  output: string
}

export interface Activity {
  id: string
  label: string
  detail: string
  status: 'running' | 'done' | 'failed'
}
export type PreviewListener = (text: string, activity?: Activity[]) => void

export type AnswerRequest = GenerateInput & { targetId: NodeId }
export type DocumentRequest = ArtifactInput & { targetId: NodeId }

// チェックポイントを持たない HTTP 版とデモ用の生成 API。
export interface TextGenerationApi {
  generate(input: GenerateInput): Promise<{ output: string }>
  createArtifact(input: ArtifactInput): Promise<ArtifactOutput>
}

// 画面からバックエンドへ頼む窓口。Space に選んだエージェントを preload 経由で呼ぶ。
// 失敗したときは、利用者に見せてよい日本語の message を持つ Error で reject する。
export interface GraphaitApi {
  ship?: (
    target: number,
    onPreview?: PreviewListener
  ) => Promise<import('../domain/node').GraphNode>
  generate: (input: AnswerRequest, onPreview?: PreviewListener) => Promise<GenerateOutput>
  createArtifact: (input: DocumentRequest, onPreview?: PreviewListener) => Promise<ArtifactOutput>
}

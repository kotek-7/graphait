import type {
  PreviewListener,
  ArtifactInput,
  GenerateInput,
  GenerationContext,
  GenerateOutput,
  ArtifactOutput
} from '../renderer/src/api/types'
import type { AgentCheckpoint } from '../renderer/src/domain/node'

export interface AgentAnswer extends GenerateOutput {
  tools?: unknown[]
}
export type ReadTools = (node: number) => unknown[]

export interface GenerationAgent {
  composeFiles(prompt: string, signal: AbortSignal, onPreview?: PreviewListener): Promise<string>
  implement(
    design: string,
    cwd: string,
    signal: AbortSignal,
    onPreview?: PreviewListener
  ): Promise<string>
  generate(
    input: GenerateInput,
    signal?: AbortSignal,
    readTools?: ReadTools,
    onPreview?: PreviewListener,
    cwd?: string
  ): Promise<AgentAnswer>
  createArtifact(
    input: ArtifactInput,
    signal?: AbortSignal,
    readTools?: ReadTools,
    onPreview?: PreviewListener,
    cwd?: string
  ): Promise<ArtifactOutput>
}

export const editPolicy =
  '成果物はこのノードに返す回答または設計文書です。調査や検証に必要なツールは使用できます。' +
  '検証用のコードや出力は一時ディレクトリで扱い、プロジェクトには実装を適用しないでください。'

export const documentPrompt =
  '対象ノードまでの会話に基づき、日本語の設計文書を作成してください。目的・確定した仕様・未決事項を区別し、本文のみを Markdown で返してください。'

export function planContinuation(
  input: ArtifactInput,
  agent: AgentCheckpoint['agent'],
  cwd?: string
): { checkpoint?: AgentCheckpoint; extra: GenerationContext[] } {
  const turns = new Map(
    input.context.flatMap((item) => ('id' in item ? [[item.id, item] as const] : []))
  )
  const baseId = input.sourceIds?.[0]
  const base = baseId === undefined ? undefined : turns.get(baseId)
  if (baseId !== undefined && !base) throw new Error('参照元の会話がありません。')
  for (const turn of turns.values()) {
    if (turn.checkpoint && turn.checkpoint.agent !== agent)
      throw new Error('この Space の生成エージェントと履歴が一致しません。')
  }
  const checkpoint = base?.checkpoint
  if (!checkpoint || !base || checkpoint.cwd !== cwd)
    return { checkpoint: undefined, extra: input.context }
  const inherited = new Set<number>()
  const visit = (id: number): void => {
    if (inherited.has(id)) return
    inherited.add(id)
    turns.get(id)?.parents.forEach(visit)
  }
  visit(base.id)
  const extra: GenerationContext[] = input.context.filter(
    (item) => 'mention' in item || !inherited.has(item.id)
  )
  return { checkpoint, extra }
}

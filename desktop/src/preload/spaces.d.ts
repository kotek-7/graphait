import type {
  PreviewListener,
  AnswerRequest,
  GenerateOutput,
  DocumentRequest,
  ArtifactOutput
} from '../renderer/src/api/types'
import type { Change } from '../renderer/src/persistence/repository'
import type { GraphNode } from '../renderer/src/domain/node'

export interface SpaceGenerationApi {
  generate(
    space: string,
    input: AnswerRequest,
    onPreview?: PreviewListener
  ): Promise<GenerateOutput>
  createArtifact(
    space: string,
    input: DocumentRequest,
    onPreview?: PreviewListener
  ): Promise<ArtifactOutput>
}

export interface Space {
  id: string
  name: string
}
export interface SpacesApi {
  list(): Promise<{ spaces: Space[]; selected: string }>
  create(name: string): Promise<Space>
  select(id: string): Promise<void>
  load(id: string): Promise<{ nodes: GraphNode[]; needsLayout: boolean }>
  apply(id: string, changes: Change[]): Promise<void>
  onClose(flush: () => Promise<boolean>): () => void
}

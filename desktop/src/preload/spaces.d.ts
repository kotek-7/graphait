import type {
  PreviewListener,
  AnswerRequest,
  GenerateOutput,
  DocumentRequest,
  ArtifactOutput
} from '../renderer/src/api/types'
import type { Change } from '../renderer/src/persistence/repository'
import type { GraphNode, ImportedFile } from '../renderer/src/domain/node'

export interface SpaceGenerationApi {
  ship(space: string, target: number, onPreview?: PreviewListener): Promise<GraphNode>
  readSnapshot(space: string, target: number, path: string, image?: boolean): Promise<string>
  checkoutChanged(space: string, target: number): Promise<boolean>
  checkoutSnapshot(space: string, target: number): Promise<void>
  openSnapshot(space: string, target: number): Promise<void>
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
  directory(space: string): Promise<string | undefined>
  chooseDirectory(space: string): Promise<string | undefined>
  clearDirectory(space: string): Promise<void>
  importFile(file: File): Promise<ImportedFile>
  revealFile(path: string): Promise<void>
  list(): Promise<{ spaces: Space[]; selected: string }>
  create(name: string): Promise<Space>
  rename(id: string, name: string): Promise<Space>
  select(id: string): Promise<void>
  load(id: string): Promise<{ nodes: GraphNode[]; needsLayout: boolean }>
  apply(id: string, changes: Change[]): Promise<void>
  onClose(flush: () => Promise<boolean>): () => void
}

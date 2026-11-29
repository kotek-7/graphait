export type NodeId = number

export interface CodexTurn {
  threadId: string
  turnId: string
}

export type AgentCheckpoint = { cwd?: string } & (
  ({ agent: 'codex' } & CodexTurn) | { agent: 'claude'; sessionId: string; messageId: string }
)

// output が空のノードは下書き。回答が入ったノードは、指示・回答・参照元を固定する。
export interface ChatNode {
  id: NodeId
  parents: NodeId[]
  instruction: string
  output: string
  file?: ImportedFile
}

export interface ImportedFile {
  name: string
  size: number
  path: string
  text?: string
  preview?: string
}

// グラフ上のノード。設計文書は、そのノードに至る履歴と一対一に対応する。
export interface ShipSnapshot {
  id: string
  base: string
  revision: string
  files: string[]
  entry: string
  source: string
  kind: 'ui' | 'code' | 'image' | 'video'
  poster?: string
}
export type ShipStep = 'design' | 'implementation' | 'local'
export interface GraphNode extends ChatNode {
  shipStep?: ShipStep
  fromDocument?: boolean
  snapshot?: ShipSnapshot
  x: number
  y: number
  checkpoint?: AgentCheckpoint
  // 旧バージョンの保存形式。読み込み時に checkpoint に変換する。
  codex?: CodexTurn
  documentPosition?: { x: number; y: number }
  width?: number
  artifact?: { kind: 'design'; markdown: string }
}

export type Lookup = (id: NodeId) => ChatNode | undefined

export function restoreCheckpoints(nodes: GraphNode[]): GraphNode[] {
  if (!nodes.some((node) => node.codex)) return nodes
  return nodes.map((node) => {
    if (!node.codex) return node
    const { codex, ...rest } = node
    return { ...rest, checkpoint: rest.checkpoint ?? { agent: 'codex', ...codex } }
  })
}

export type NodeId = number

export interface CodexTurn {
  threadId: string
  turnId: string
}

// output が空のノードは下書き。回答が入ったノードは、指示・回答・参照元を固定する。
export interface ChatNode {
  id: NodeId
  parents: NodeId[]
  instruction: string
  output: string
}

// グラフ上のノード。設計文書は、そのノードに至る履歴と一対一に対応する。
export interface GraphNode extends ChatNode {
  x: number
  y: number
  codex?: CodexTurn
  width?: number
  artifact?: { kind: 'design'; markdown: string }
}

export type Lookup = (id: NodeId) => ChatNode | undefined

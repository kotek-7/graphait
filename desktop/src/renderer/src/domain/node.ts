export type NodeId = number

// output が空のノードは下書き。回答が入ったノードは、指示・回答・参照元を固定する。
export interface ChatNode {
  id: NodeId
  parents: NodeId[]
  instruction: string
  output: string
}

export type Lookup = (id: NodeId) => ChatNode | undefined

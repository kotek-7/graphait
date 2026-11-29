import type { ChatNode, Lookup, NodeId } from './node'

// 履歴の一件。parents は、その回答を作ったときの参照元。
export interface Turn {
  id: NodeId
  parents: NodeId[]
  instruction: string
  output: string
  source?: 'file'
}

// 明示的に選ばれた祖先の回答の再掲。
export interface Mention {
  mention: NodeId
  instruction: string
  output: string
  source?: 'file'
}

export type ContextItem = Turn | Mention

// 親の指定順が、独立した枝どうしの順序を決める。共有する祖先は一度だけ現れる。
export function conversationPath(target: ChatNode, lookup: Lookup): Turn[] {
  return mergedConversation([target], lookup)
}

export function mergedConversation(sources: ChatNode[], lookup: Lookup): Turn[] {
  const turns: Turn[] = []
  const visited = new Set<NodeId>()
  const visiting = new Set<NodeId>()

  function visit(node: ChatNode | undefined): void {
    if (!node || !node.output) throw new Error('参照先の回答が見つかりません。')
    if (visited.has(node.id)) return
    if (visiting.has(node.id)) throw new Error('接続が循環しています。')
    visiting.add(node.id)
    for (const id of node.parents) visit(lookup(id))
    visiting.delete(node.id)
    visited.add(node.id)
    turns.push({
      id: node.id,
      parents: [...node.parents],
      instruction: node.instruction,
      ...(node.file ? { source: 'file' as const } : {}),
      output: node.output
    })
  }

  for (const source of sources) visit(source)
  return turns
}

// 生成入力は、履歴の後ろに言及を並べる。言及は、選ばれた参照元のうち、
// ほかの参照元の祖先でもあるものだけ。枝の合流で共有するだけの祖先は再掲しない。
export function generationContext(sources: ChatNode[], lookup: Lookup): ContextItem[] {
  const history = mergedConversation(sources, lookup)
  const ancestorIds = new Set(history.flatMap((turn) => turn.parents))
  const mentions: Mention[] = sources
    .filter((node) => ancestorIds.has(node.id))
    .map((node) => ({
      mention: node.id,
      ...(node.file ? { source: 'file' as const } : {}),
      instruction: node.instruction,
      output: node.output
    }))
  return [...history, ...mentions]
}

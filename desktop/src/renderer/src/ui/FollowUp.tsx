import { useState } from 'react'
import type { GraphNode } from '../domain/node'
import { useGraphStore } from '../store/graphStore'

// 回答の下に次の指示を書き、Enter で子ノードを足す。回答が届くまでは入力できない。
export function FollowUp({ node }: { node: GraphNode }): React.JSX.Element {
  const [text, setText] = useState('')
  const branch = useGraphStore((state) => state.branch)
  const disabled = !node.output

  return (
    <input
      type="text"
      value={text}
      disabled={disabled}
      aria-label={`ノード ${node.id} の回答に続けて指示を入力`}
      placeholder={disabled ? '回答が届くと入力できます' : '次の指示を入力　↵'}
      enterKeyHint="send"
      className="nodrag w-full rounded border border-zinc-300 bg-zinc-50 px-2.5 py-2 text-sm outline-none placeholder:text-zinc-400 focus-visible:border-amber-500 disabled:opacity-55 dark:border-zinc-600 dark:bg-zinc-800"
      onChange={(event) => setText(event.target.value)}
      onKeyDown={(event) => {
        // 日本語入力の変換を確定する Enter では送信しない。
        if (event.key !== 'Enter' || event.nativeEvent.isComposing || event.repeat) return
        event.preventDefault()
        const instruction = text.trim()
        if (!instruction) return
        setText('')
        branch([node.id], instruction)
      }}
    />
  )
}

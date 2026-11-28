import { useState } from 'react'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Icon } from './Icon'

interface HastNode {
  type?: string
  value?: string
  properties?: { className?: string[] }
  children?: HastNode[]
}

const textOf = (node: HastNode | undefined): string =>
  node?.type === 'text' ? (node.value ?? '') : (node?.children ?? []).map(textOf).join('')

function CodeBlock({
  language,
  text,
  children
}: {
  language: string
  text: string
  children: React.ReactNode
}): React.JSX.Element {
  const [copied, setCopied] = useState(false)

  async function copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 1200)
    } catch {
      // クリップボードを使えないときは、そのまま選択してコピーしてもらう。
    }
  }

  return (
    <div className="not-prose my-3 overflow-hidden rounded-md border border-code-line bg-code">
      <div className="flex items-center justify-between border-b border-code-line bg-code-bar px-2 py-0.5 font-mono text-xs text-ink-muted">
        <span>{language}</span>
        <button
          type="button"
          title="コードをコピー"
          aria-label="コードをコピー"
          className="nodrag grid size-6 place-items-center rounded hover:bg-button-hover hover:text-ink"
          onClick={() => void copy()}
        >
          <Icon name={copied ? 'check' : 'copy'} className="size-3.5" />
        </button>
      </div>
      <pre className="overflow-x-auto px-3 py-2.5 text-[0.87em] leading-[1.55] text-ink-response">
        {children}
      </pre>
    </div>
  )
}

// 生の HTML と画像は描画しない。リンクは外部ブラウザーで開く。
export function Answer({ source, label }: { source: string; label: string }): React.JSX.Element {
  return (
    <section
      aria-label={label}
      className="prose prose-sm prose-graphait nodrag max-w-none cursor-text leading-[1.75] select-text"
    >
      <Markdown
        remarkPlugins={[remarkGfm]}
        disallowedElements={['img']}
        components={{
          a: ({ href, children }) => (
            <a href={href} target="_blank" rel="noopener noreferrer">
              {children}
            </a>
          ),
          table: ({ children }) => (
            <div className="overflow-x-auto rounded-md border border-code-line">
              <table className="my-0 min-w-full">{children}</table>
            </div>
          ),
          pre: ({ node, children }) => {
            const code = (node as unknown as HastNode | undefined)?.children?.[0]
            const language =
              code?.properties?.className?.find((name) => name.startsWith('language-'))?.slice(9) ??
              ''
            return (
              <CodeBlock language={language} text={textOf(code)}>
                {children}
              </CodeBlock>
            )
          }
        }}
      >
        {source}
      </Markdown>
    </section>
  )
}

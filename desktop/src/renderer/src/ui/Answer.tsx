import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

interface AnswerProps {
  source: string
  label: string
}

// 生の HTML と画像は描画しない。リンクは外部ブラウザーで開く。
export function Answer({ source, label }: AnswerProps): React.JSX.Element {
  return (
    <section
      aria-label={label}
      className="prose prose-sm dark:prose-invert nodrag max-w-none cursor-text select-text"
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
            <div className="overflow-x-auto">
              <table>{children}</table>
            </div>
          )
        }}
      >
        {source}
      </Markdown>
    </section>
  )
}

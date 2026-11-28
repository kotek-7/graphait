import { AgentSettings } from './AgentSettings'

// 上部の帯。製品名と、いま開いている Space の名前。
export function AppHeader({ spaceName }: { spaceName: string }): React.JSX.Element {
  return (
    <header className="flex h-[54px] shrink-0 items-center gap-[18px] border-b border-chrome-line bg-chrome px-5">
      <b className="text-xl tracking-[-0.7px]">
        <i className="text-accent-strong not-italic">⌘</i> Graphait
      </b>
      <span className="text-ink-muted" aria-hidden="true">
        /
      </span>
      <span>{spaceName}</span>
      <AgentSettings />
    </header>
  )
}

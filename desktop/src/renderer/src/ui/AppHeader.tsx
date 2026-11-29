import { useRef, useState } from 'react'
import type { Space } from '../../../preload/spaces'
import { useSpace } from '../persistence'
import { Icon } from './Icon'
import { AgentSettings } from './AgentSettings'
import { fieldClass, buttonClass } from './styles'

interface Props {
  spaces: Space[]
  busy: boolean
  error: string
  switchSpace(target: { id: string } | { name: string }): Promise<boolean>
}

export function AppHeader({ spaces, busy, error, switchSpace }: Props): React.JSX.Element {
  const { id } = useSpace()
  const [name, setName] = useState('')
  const popover = useRef<HTMLDivElement>(null)
  async function choose(target: { id: string } | { name: string }): Promise<void> {
    if (await switchSpace(target)) popover.current?.hidePopover()
  }
  return (
    <header className="flex h-[54px] shrink-0 items-center gap-[18px] border-b border-chrome-line bg-chrome px-5">
      <b className="flex items-center gap-2 text-xl tracking-tight">
        <i
          aria-hidden="true"
          className="grid size-8 place-items-center rounded-lg bg-accent text-white not-italic"
        >
          ⌘
        </i>{' '}
        Graphait
      </b>
      <span className="text-ink-muted" aria-hidden="true">
        /
      </span>
      <button
        className="inline-flex min-w-0 max-w-[45vw] items-center gap-1"
        popoverTarget="space-list"
        title="Space を切り替える"
      >
        <span className="truncate">{spaces.find((space) => space.id === id)?.name}</span>
        <Icon name="chevronDown" className="size-3.5" />
      </button>
      <div
        ref={popover}
        id="space-list"
        popover="auto"
        className="fixed inset-auto top-12 left-32 m-0 w-72 max-w-[80vw] p-2 text-sm"
      >
        <nav aria-label="Space 一覧" className="max-h-[50vh] overflow-auto">
          {spaces.map((space) => (
            <button
              key={space.id}
              aria-current={space.id === id ? 'page' : undefined}
              disabled={busy}
              className="block w-full truncate rounded px-2 py-1 text-left hover:bg-button aria-[current=page]:bg-bar-draft aria-[current=page]:text-accent-strong"
              onClick={() => void choose({ id: space.id })}
            >
              {space.name}
            </button>
          ))}
        </nav>
        <form
          className="mt-2 flex gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            if (name.trim()) void choose({ name })
          }}
        >
          <input
            className={`min-w-0 flex-1 ${fieldClass}`}
            aria-label="Space 名"
            placeholder="Space 名"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <button className={buttonClass} disabled={busy || !name.trim()}>
            作成
          </button>
        </form>
        {error && (
          <p role="alert" className="mt-2 text-error">
            {error}
          </p>
        )}
      </div>
      <AgentSettings />
    </header>
  )
}

import { useEffect, useRef } from 'react'
import { commands } from '../commands/commands'
import { useGuideStore } from '../commands/guideStore'
import { formatCombo } from '../commands/keys'
import type { Command } from '../commands/registry'
import type { CommandContext } from '../commands/context'

const GROUP_ORDER = ['表示', '選択', 'ノード', '入力', '合流の選択中', '拡大表示', 'ガイド']

function grouped(): [string, Command<CommandContext>[]][] {
  const groups = new Map<string, Command<CommandContext>[]>()
  for (const command of commands) {
    groups.set(command.group, [...(groups.get(command.group) ?? []), command])
  }
  return [...groups].sort(([a], [b]) => GROUP_ORDER.indexOf(a) - GROUP_ORDER.indexOf(b))
}

// キーの一覧。登録されたコマンドから作るので、実際の割り当てと食い違わない。
export function ShortcutGuide(): React.JSX.Element {
  const open = useGuideStore((state) => state.open)
  const close = useGuideStore((state) => state.close)
  const dialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const element = dialog.current
    if (!element) return
    if (open && !element.open) element.showModal()
    else if (!open && element.open) element.close()
  }, [open])

  return (
    <dialog
      ref={dialog}
      aria-label="キーの一覧"
      className="m-auto max-h-[80dvh] w-[min(720px,90vw)] overflow-auto rounded-lg border border-card-line shadow-overlay bg-card p-5 text-ink backdrop:bg-black/40"
      onClose={close}
      onClick={(event) => {
        if (event.target === event.currentTarget) close()
      }}
    >
      {open &&
        grouped().map(([group, items]) => (
          <section key={group} className="mb-4 last:mb-0">
            <h2 className="mb-1.5 text-xs font-semibold tracking-[0.08em] text-ink-muted">
              {group}
            </h2>
            <dl>
              {items.map((command) => (
                <div
                  key={command.id}
                  className="flex items-baseline justify-between gap-4 border-b border-divider py-1.5 last:border-b-0"
                >
                  <dt className="text-sm">
                    {command.title}
                    {command.condition && (
                      <span className="ml-2 text-xs text-ink-muted">{command.condition}</span>
                    )}
                  </dt>
                  <dd className="flex shrink-0 flex-wrap justify-end gap-1">
                    {command.keys.map((key) => (
                      <kbd
                        key={key}
                        className="rounded border border-button-line bg-button px-1.5 py-0.5 font-mono text-xs"
                      >
                        {formatCombo(key)}
                      </kbd>
                    ))}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
    </dialog>
  )
}

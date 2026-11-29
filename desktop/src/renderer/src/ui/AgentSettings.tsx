import { useState } from 'react'
import type { AgentName, AgentPreference } from '../../../preload/settings'
import { useSpace } from '../persistence'
import { Icon } from './Icon'
import { fieldClass, ghostButtonClass } from './styles'

const names = { codex: 'Codex', claude: 'Claude Code' }

export function AgentSettings(): React.JSX.Element {
  const { id } = useSpace()
  const [settings, setSettings] = useState<AgentPreference>()
  const [directory, setDirectory] = useState<string>()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function read(): Promise<void> {
    setError('')
    try {
      setDirectory(await window.spaces.directory(id))
      setSettings(await window.settings.get(id))
    } catch {
      setError('設定を読み込めませんでした。')
    }
  }

  async function save(agent: AgentName): Promise<void> {
    setSaving(true)
    setError('')
    try {
      setSettings(await window.settings.set(id, agent))
    } catch {
      setError('設定を保存できませんでした。')
    } finally {
      setSaving(false)
    }
  }

  async function changeDirectory(clear: boolean): Promise<void> {
    setSaving(true)
    setError('')
    try {
      if (clear) {
        await window.spaces.clearDirectory(id)
        setDirectory(undefined)
      } else {
        setDirectory(await window.spaces.chooseDirectory(id))
      }
    } catch {
      setError('作業フォルダを設定できませんでした。')
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <button
        type="button"
        popoverTarget="agent-settings"
        title="設定"
        aria-label="設定"
        className={`ml-auto ${ghostButtonClass}`}
      >
        <Icon name="settings" />
      </button>
      <div
        id="agent-settings"
        popover="auto"
        aria-label="設定"
        onToggle={(event) => {
          if (event.newState === 'open') void read()
        }}
        className="fixed inset-auto top-12 right-4 m-0 w-64 max-w-[calc(100vw-2rem)] p-4 text-sm"
      >
        <label className="flex items-center justify-between gap-3">
          エージェント
          <select
            autoFocus
            className={fieldClass}
            disabled={!settings || saving}
            value={settings?.preferred ?? ''}
            onChange={(e) => void save(e.target.value as AgentName)}
          >
            {!settings && <option value="">…</option>}
            <option value="codex">Codex</option>
            <option value="claude">Claude Code</option>
          </select>
        </label>
        {settings?.forced ? (
          <p className="mt-2 text-xs text-ink-muted">
            この Space では {names[settings.active]} を使用しています。
          </p>
        ) : (
          settings &&
          settings.active !== settings.preferred && (
            <p role="status" className="mt-2 text-xs text-ink-muted">
              この Space は {names[settings.active]} のままです。未生成の Space では{' '}
              {names[settings.preferred]} を使います。
            </p>
          )
        )}
        <fieldset className="mt-4" disabled={saving || !settings}>
          <legend>この Space の作業フォルダ</legend>
          <p className="my-2 break-all text-xs text-ink-muted">{directory ?? '未設定'}</p>
          <button
            type="button"
            className={ghostButtonClass}
            onClick={() => void changeDirectory(false)}
          >
            {directory ? '変更' : '選択'}
          </button>
          {directory && (
            <button
              type="button"
              className={ghostButtonClass}
              onClick={() => void changeDirectory(true)}
            >
              解除
            </button>
          )}
        </fieldset>
        {error && (
          <p role="alert" className="mt-2 text-error">
            {error}
          </p>
        )}
      </div>
    </>
  )
}

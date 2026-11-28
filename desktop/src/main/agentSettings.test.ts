import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { loadAgentSettings } from './agentSettings'

it('選択を再起動後も保持し、生成中の Space と起動時の指定を優先する', () => {
  const dir = mkdtempSync(join(tmpdir(), 'graphait-settings-'))
  try {
    const file = join(dir, 'settings.json')
    const settings = loadAgentSettings(file)
    expect(settings.get().active).toBe('codex')
    settings.set('claude')
    expect(loadAgentSettings(file).get().active).toBe('claude')
    expect(settings.get('codex')).toEqual({ preferred: 'claude', active: 'codex', forced: false })
    expect(loadAgentSettings(file, 'codex').get()).toEqual({
      preferred: 'claude',
      active: 'codex',
      forced: true
    })
    expect(() => settings.set('unknown')).toThrow()
    expect(loadAgentSettings(file).get().preferred).toBe('claude')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

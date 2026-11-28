import { randomUUID } from 'node:crypto'
import { readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import type { AgentName, AgentPreference } from '../preload/settings'

function agentName(value: unknown): AgentName {
  if (value === 'codex' || value === 'claude') return value
  throw new Error('Codex または Claude Code を選んでください。')
}

export function loadAgentSettings(
  file: string,
  override?: string
): { get(bound?: AgentName): AgentPreference; set(value: unknown): void } {
  let preferred: AgentName = 'codex'
  try {
    preferred = agentName(JSON.parse(readFileSync(file, 'utf8')).agent)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT')
      console.warn('エージェント設定を読み込めなかったため、既定値を使います。')
  }
  const forced = override === undefined ? undefined : agentName(override)
  return {
    get(bound?: AgentName): AgentPreference {
      return { preferred, active: bound ?? forced ?? preferred, forced: !!forced }
    },
    set(value: unknown): void {
      const agent = agentName(value)
      const temporary = file + '.' + randomUUID()
      try {
        writeFileSync(temporary, JSON.stringify({ agent }) + '\n', { mode: 0o600 })
        renameSync(temporary, file)
        preferred = agent
      } finally {
        rmSync(temporary, { force: true })
      }
    }
  }
}

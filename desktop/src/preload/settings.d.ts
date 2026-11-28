export type AgentName = 'codex' | 'claude'

export interface AgentPreference {
  preferred: AgentName
  active: AgentName
  forced: boolean
}

export interface SettingsApi {
  get(space: string): Promise<AgentPreference>
  set(space: string, agent: AgentName): Promise<AgentPreference>
}

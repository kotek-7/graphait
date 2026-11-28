export type AgentName = 'codex' | 'claude'

export interface AgentPreference {
  preferred: AgentName
  active: AgentName
  forced: boolean
}

export interface SettingsApi {
  get(): Promise<AgentPreference>
  set(agent: AgentName): Promise<AgentPreference>
}

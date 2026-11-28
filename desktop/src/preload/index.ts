import { contextBridge, ipcRenderer } from 'electron'
import type { SettingsApi } from './settings'
import type { GraphaitApi, GenerateOutput } from '../renderer/src/api/types'

async function request(channel: string, input: unknown): Promise<GenerateOutput> {
  const result = await ipcRenderer.invoke(channel, input)
  if ('error' in result) throw new Error(result.error)
  return result
}

const api: GraphaitApi = {
  generate: (input) => request('graphait:generate', input),
  createArtifact: (input) => request('graphait:document', input)
}

contextBridge.exposeInMainWorld('api', api)

const settings: SettingsApi = {
  get: () => ipcRenderer.invoke('settings:get'),
  set: (agent) => ipcRenderer.invoke('settings:set', agent)
}
contextBridge.exposeInMainWorld('settings', settings)

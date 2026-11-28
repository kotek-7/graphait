import { contextBridge, ipcRenderer } from 'electron'
import type { SettingsApi } from './settings'
import type { SpacesApi, SpaceGenerationApi } from './spaces'
import type { GenerateOutput } from '../renderer/src/api/types'

async function request(channel: string, space: string, input: unknown): Promise<GenerateOutput> {
  const result = await ipcRenderer.invoke(channel, space, input)
  if ('error' in result) throw new Error(result.error)
  return result
}

const api: SpaceGenerationApi = {
  generate: (space, input) => request('graphait:generate', space, input),
  createArtifact: (space, input) => request('graphait:document', space, input)
}

contextBridge.exposeInMainWorld('api', api)

const settings: SettingsApi = {
  get: (space) => ipcRenderer.invoke('settings:get', space),
  set: (space, agent) => ipcRenderer.invoke('settings:set', space, agent)
}
contextBridge.exposeInMainWorld('settings', settings)

const spaces: SpacesApi = {
  list: () => ipcRenderer.invoke('spaces:list'),
  create: (name) => ipcRenderer.invoke('spaces:create', name),
  select: (id) => ipcRenderer.invoke('spaces:select', id),
  load: (id) => ipcRenderer.invoke('spaces:load', id),
  apply: (id, changes) => ipcRenderer.invoke('spaces:apply', id, changes),
  onClose: (flush) => {
    const handler = async (): Promise<void> => {
      let saved = false
      try {
        saved = await flush()
      } finally {
        ipcRenderer.send('spaces:flushed', saved)
      }
    }
    ipcRenderer.on('spaces:closing', handler)
    ipcRenderer.send('spaces:ready')
    return () => {
      ipcRenderer.removeListener('spaces:closing', handler)
    }
  }
}
contextBridge.exposeInMainWorld('spaces', spaces)

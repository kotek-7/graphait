import { contextBridge, ipcRenderer, webUtils } from 'electron'
import type { SettingsApi } from './settings'
import type { SpacesApi, SpaceGenerationApi } from './spaces'
import type { GenerateOutput, ArtifactOutput, PreviewListener } from '../renderer/src/api/types'

async function request<T>(
  channel: string,
  space: string,
  input: unknown,
  onPreview?: PreviewListener
): Promise<T> {
  const id = onPreview ? crypto.randomUUID() : undefined
  const topic = 'graphait:preview:' + id
  const receive = (_event: Electron.IpcRendererEvent, ...args: Parameters<PreviewListener>): void =>
    onPreview?.(...args)
  if (onPreview) ipcRenderer.on(topic, receive)
  try {
    const result = await ipcRenderer.invoke(channel, space, input, id)
    if ('error' in result) throw new Error(result.error)
    return result
  } finally {
    if (onPreview) ipcRenderer.removeListener(topic, receive)
  }
}

const api: SpaceGenerationApi = {
  ship: (space, target, onPreview) => request('ship:run', space, target, onPreview),
  readSnapshot: (space, target, path, image) =>
    ipcRenderer.invoke('ship:read', space, target, path, image),
  checkoutChanged: (space, target) => ipcRenderer.invoke('ship:changed', space, target),
  checkoutSnapshot: (space, target) => ipcRenderer.invoke('ship:checkout', space, target),
  openSnapshot: (space, target) => ipcRenderer.invoke('ship:open', space, target),
  generate: (space, input, onPreview) =>
    request<GenerateOutput>('graphait:generate', space, input, onPreview),
  createArtifact: (space, input, onPreview) =>
    request<ArtifactOutput>('graphait:document', space, input, onPreview)
}

contextBridge.exposeInMainWorld('api', api)

const settings: SettingsApi = {
  get: (space) => ipcRenderer.invoke('settings:get', space),
  set: (space, agent) => ipcRenderer.invoke('settings:set', space, agent)
}
contextBridge.exposeInMainWorld('settings', settings)

const spaces: SpacesApi = {
  directory: (id) => ipcRenderer.invoke('spaces:directory', id),
  chooseDirectory: (id) => ipcRenderer.invoke('spaces:choose-directory', id),
  clearDirectory: (id) => ipcRenderer.invoke('spaces:clear-directory', id),
  importFile: async (file) => {
    const path = webUtils.getPathForFile(file)
    const source = path || { name: file.name, bytes: new Uint8Array(await file.arrayBuffer()) }
    return ipcRenderer.invoke('spaces:import-file', source)
  },
  revealFile: (path) => ipcRenderer.invoke('spaces:reveal-file', path),
  list: () => ipcRenderer.invoke('spaces:list'),
  create: (name) => ipcRenderer.invoke('spaces:create', name),
  rename: (id, name) => ipcRenderer.invoke('spaces:rename', id, name),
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

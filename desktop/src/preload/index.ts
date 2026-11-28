import { contextBridge, ipcRenderer } from 'electron'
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

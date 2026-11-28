import type { GraphaitApi } from './types'

export function spaceApi(id: string): GraphaitApi {
  return {
    generate: (input) => window.api.generate(id, input),
    createArtifact: (input) => window.api.createArtifact(id, input)
  }
}

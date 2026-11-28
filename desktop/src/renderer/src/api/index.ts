import type { GraphaitApi } from './types'

export const api: GraphaitApi = {
  generate: (input) => window.api.generate(input),
  createArtifact: (input) => window.api.createArtifact(input)
}

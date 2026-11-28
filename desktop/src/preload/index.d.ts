import type { SettingsApi } from './settings'

import type { SpacesApi, SpaceGenerationApi } from './spaces'

declare global {
  interface Window {
    api: SpaceGenerationApi
    spaces: SpacesApi
    settings: SettingsApi
  }
}

import type { SettingsApi } from './settings'
import type { GraphaitApi } from '../renderer/src/api/types'

declare global {
  interface Window {
    api: GraphaitApi
    settings: SettingsApi
  }
}

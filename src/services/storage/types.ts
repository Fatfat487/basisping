import type { AppState } from '../../types'

/**
 * Persistence abstraction. The MVP ships a localStorage adapter; a Supabase free-tier adapter
 * can implement the same interface later (async load/save already anticipated).
 */
export interface StorageAdapter {
  readonly id: string
  load(): Promise<AppState | null>
  save(state: AppState): Promise<void>
  clear(): Promise<void>
}

export interface KeyValueStore {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

export function emptyState(): AppState {
  return {
    version: 1,
    positions: [],
    fired: {},
    history: [],
    settings: { plan: 'free', quoteProvider: 'mock', checkFrequency: 'daily' },
    waitlist: [],
  }
}

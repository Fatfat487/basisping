import type { AppState } from '../../types'
import { exportStateToJson, importStateFromJson } from './backup'
import type { KeyValueStore, StorageAdapter } from './types'

export const STORAGE_KEY = 'basisping:state:v1'

export class MemoryStore implements KeyValueStore {
  private m = new Map<string, string>()
  getItem(k: string) { return this.m.has(k) ? (this.m.get(k) as string) : null }
  setItem(k: string, v: string) { this.m.set(k, v) }
  removeItem(k: string) { this.m.delete(k) }
}

export class LocalStorageAdapter implements StorageAdapter {
  readonly id = 'localStorage'
  private readonly store: KeyValueStore
  private readonly key: string
  constructor(store: KeyValueStore, key = STORAGE_KEY) {
    this.store = store
    this.key = key
  }

  async load(): Promise<AppState | null> {
    const raw = this.store.getItem(this.key)
    if (!raw) return null
    const res = importStateFromJson(raw)
    return res.ok ? res.state : null
  }

  async save(state: AppState): Promise<void> {
    this.store.setItem(this.key, exportStateToJson(state))
  }

  async clear(): Promise<void> {
    this.store.removeItem(this.key)
  }
}

export function createDefaultStorage(): StorageAdapter {
  let store: KeyValueStore
  try {
    const ls = globalThis.localStorage
    ls.getItem('__basisping_probe__')
    store = ls
  } catch {
    store = new MemoryStore()
  }
  return new LocalStorageAdapter(store)
}

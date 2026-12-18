import { describe, expect, it } from 'vitest'
import { samplePortfolio } from '../../data/sample'
import { emptyState } from './types'
import { exportStateToJson, importStateFromJson } from './backup'
import { LocalStorageAdapter, MemoryStore } from './LocalStorageAdapter'

describe('JSON export/import', () => {
  it('round-trips full state', () => {
    const state = emptyState()
    state.positions = samplePortfolio()
    state.positions[0].priceOverride = 250
    state.fired = { 's-aapl:s-aapl-b0': '2026-12-18T00:00:00.000Z' }
    state.settings.plan = 'pro'
    state.waitlist = [{ email: 'a@b.c', plan: 'pro', brokers: 'Moomoo', createdAt: 'x' }]
    const json = exportStateToJson(state)
    expect(JSON.parse(json).format).toBe('basisping-backup')
    const res = importStateFromJson(json)
    expect(res.ok).toBe(true)
    if (res.ok) expect(res.state).toEqual(state)
  })
  it('accepts a bare state object', () => {
    const state = emptyState()
    state.positions = samplePortfolio().slice(0, 1)
    const res = importStateFromJson(JSON.stringify(state))
    expect(res.ok && res.state.positions).toHaveLength(1)
  })
  it('rejects invalid JSON and non-backups', () => {
    expect(importStateFromJson('{nope').ok).toBe(false)
    expect(importStateFromJson('{"foo":1}').ok).toBe(false)
  })
  it('skips invalid positions with warnings', () => {
    const res = importStateFromJson(JSON.stringify({ positions: [{ id: 'x', ticker: 'A', shares: -1, avgCost: 1 }, ...samplePortfolio().slice(0, 2)] }))
    expect(res.ok).toBe(true)
    if (res.ok) { expect(res.state.positions).toHaveLength(2); expect(res.warnings).toHaveLength(1) }
  })
})

describe('LocalStorageAdapter', () => {
  it('saves, loads and clears', async () => {
    const store = new MemoryStore()
    const adapter = new LocalStorageAdapter(store)
    expect(await adapter.load()).toBeNull()
    const state = emptyState()
    state.positions = samplePortfolio()
    await adapter.save(state)
    expect(await adapter.load()).toEqual(state)
    await adapter.clear()
    expect(await adapter.load()).toBeNull()
  })
  it('returns null for corrupt data', async () => {
    const store = new MemoryStore()
    store.setItem('basisping:state:v1', 'garbage')
    expect(await new LocalStorageAdapter(store).load()).toBeNull()
  })
})

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { AlertEvent, AppState, Plan, Position, WaitlistEntry } from '../types'
import { FREE_POSITION_LIMIT } from '../types'
import { runAlertCheck, type RunResult } from '../engine/alerts'
import { createDefaultStorage, emptyState, exportStateToJson, importStateFromJson } from '../services/storage'
import { getQuoteProvider, mockQuoteProvider, type Quote } from '../services/quotes'
import { samplePortfolio } from '../data/sample'

const storage = createDefaultStorage()

export interface AppStore {
  state: AppState
  loaded: boolean
  quotes: Record<string, Quote>
  /** Effective price per position id (override > quote). */
  prices: Record<string, number>
  quoteSource: string
  refreshQuotes: () => Promise<void>
  setPositions: (updater: (prev: Position[]) => Position[]) => void
  addPositions: (positions: Position[]) => { added: number; blocked: number }
  updatePosition: (p: Position) => void
  deletePosition: (id: string) => void
  loadSample: () => void
  clearAll: () => void
  setPlan: (plan: Plan) => void
  runCheck: (simulated?: boolean) => RunResult
  recordEvents: (events: AlertEvent[], fired: AppState['fired']) => void
  setFired: (fired: AppState['fired']) => void
  clearHistory: () => void
  exportJson: () => string
  importJson: (json: string) => { ok: boolean; message: string }
  addWaitlist: (entry: WaitlistEntry) => void
  positionLimitReached: boolean
  isSample: boolean
}

export function useAppState(): AppStore {
  const [state, setState] = useState<AppState>(emptyState)
  const [loaded, setLoaded] = useState(false)
  const [quotes, setQuotes] = useState<Record<string, Quote>>({})
  const [isSample, setIsSample] = useState(false)
  const stateRef = useRef(state)
  stateRef.current = state

  useEffect(() => {
    storage.load().then((s) => {
      if (s) setState(s)
      setLoaded(true)
    })
  }, [])

  useEffect(() => {
    if (loaded) void storage.save(state)
  }, [state, loaded])

  const provider = useMemo(() => getQuoteProvider(state.settings.quoteProvider), [state.settings.quoteProvider])

  const refreshQuotes = useCallback(async () => {
    const tickers = Array.from(new Set(stateRef.current.positions.map((p) => p.ticker)))
    if (!tickers.length) { setQuotes({}); return }
    try {
      setQuotes(await provider.getQuotes(tickers))
    } catch {
      setQuotes(await mockQuoteProvider.getQuotes(tickers))
    }
  }, [provider])

  const tickerKey = state.positions.map((p) => p.ticker).join(',')
  useEffect(() => {
    if (loaded) void refreshQuotes()
  }, [tickerKey, loaded, refreshQuotes])

  const prices = useMemo(() => {
    const out: Record<string, number> = {}
    for (const p of state.positions) {
      if (p.priceOverride != null) out[p.id] = p.priceOverride
      else if (quotes[p.ticker]) out[p.id] = quotes[p.ticker].price
    }
    return out
  }, [state.positions, quotes])

  const setPositions = useCallback((updater: (prev: Position[]) => Position[]) => {
    setState((s) => ({ ...s, positions: updater(s.positions) }))
  }, [])

  const limit = state.settings.plan === 'free' ? FREE_POSITION_LIMIT : Infinity
  const positionLimitReached = state.positions.length >= limit

  const addPositions = useCallback((positions: Position[]) => {
    const s = stateRef.current
    const lim = s.settings.plan === 'free' ? FREE_POSITION_LIMIT : Infinity
    const room = Math.max(0, lim - s.positions.length)
    const accepted = positions.slice(0, room)
    setState((cur) => ({ ...cur, positions: [...cur.positions, ...accepted] }))
    setIsSample(false)
    return { added: accepted.length, blocked: positions.length - accepted.length }
  }, [])

  const updatePosition = useCallback((p: Position) => setPositions((prev) => prev.map((x) => (x.id === p.id ? p : x))), [setPositions])
  const deletePosition = useCallback((id: string) => setPositions((prev) => prev.filter((x) => x.id !== id)), [setPositions])

  const loadSample = useCallback(() => {
    setState((s) => ({ ...s, positions: samplePortfolio(), fired: {}, history: [] }))
    setIsSample(true)
  }, [])

  const clearAll = useCallback(() => {
    setState((s) => ({ ...s, positions: [], fired: {}, history: [] }))
    setIsSample(false)
  }, [])

  const setPlan = useCallback((plan: Plan) => setState((s) => ({ ...s, settings: { ...s.settings, plan } })), [])

  const recordEvents = useCallback((events: AlertEvent[], fired: AppState['fired']) => {
    setState((s) => ({ ...s, fired, history: [...events.slice().reverse(), ...s.history].slice(0, 200) }))
  }, [])

  const runCheck = useCallback((simulated = false) => {
    const s = stateRef.current
    const r = runAlertCheck(s.positions, prices, s.fired, { simulated })
    recordEvents(r.events, r.fired)
    return r
  }, [prices, recordEvents])

  const setFired = useCallback((fired: AppState['fired']) => setState((s) => ({ ...s, fired })), [])
  const clearHistory = useCallback(() => setState((s) => ({ ...s, history: [], fired: {} })), [])

  const exportJson = useCallback(() => exportStateToJson(stateRef.current), [])
  const importJson = useCallback((json: string) => {
    const res = importStateFromJson(json)
    if (!res.ok) return { ok: false, message: res.error }
    setState(res.state)
    setIsSample(false)
    return { ok: true, message: 'Restored ' + res.state.positions.length + ' position(s)' + (res.warnings.length ? ' · ' + res.warnings.join(', ') : '') }
  }, [])

  const addWaitlist = useCallback((entry: WaitlistEntry) => {
    setState((s) => ({ ...s, waitlist: [...s.waitlist.filter((w) => w.email !== entry.email), entry] }))
  }, [])

  return {
    state, loaded, quotes, prices, quoteSource: provider.simulated ? 'Demo prices (mock provider)' : provider.name, refreshQuotes,
    setPositions, addPositions, updatePosition, deletePosition, loadSample, clearAll, setPlan, runCheck, recordEvents, setFired,
    clearHistory, exportJson, importJson, addWaitlist, positionLimitReached, isSample,
  }
}

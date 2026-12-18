export interface AlertBand {
  id: string
  /** Signed percent from cost basis: +15 = take-profit at +15%, -8 = stop-loss at -8%. */
  percent: number
  enabled: boolean
  label?: string
}

export interface Position {
  id: string
  ticker: string
  shares: number
  /** Average cost basis per share. */
  avgCost: number
  broker?: string
  bands: AlertBand[]
  /** Manual/test price override (per share). Takes precedence over the quote provider. */
  priceOverride?: number | null
  createdAt: string
}

export type Plan = 'free' | 'pro'

export interface AlertEvent {
  id: string
  positionId: string
  ticker: string
  bandId: string
  bandPercent: number
  kind: 'take_profit' | 'stop_loss'
  triggerPrice: number
  price: number
  avgCost: number
  shares: number
  pnlPct: number
  pnlUsd: number
  broker?: string
  firedAt: string
  simulated: boolean
}

/** Keyed by "positionId:bandId" -> ISO timestamp when the band last fired (while still breached). */
export type FiredState = Record<string, string>

export interface WaitlistEntry {
  email: string
  plan: 'free' | 'pro'
  brokers: string
  createdAt: string
}

export interface Settings {
  plan: Plan
  quoteProvider: 'mock' | 'http'
  checkFrequency: 'daily' | 'realtime'
}

export interface AppState {
  version: 1
  positions: Position[]
  fired: FiredState
  history: AlertEvent[]
  settings: Settings
  waitlist: WaitlistEntry[]
}

export const FREE_POSITION_LIMIT = 3

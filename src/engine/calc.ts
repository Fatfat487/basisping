import type { AlertBand } from '../types'

export type BandKind = 'take_profit' | 'stop_loss'

export function bandKind(percent: number): BandKind {
  return percent >= 0 ? 'take_profit' : 'stop_loss'
}

/** Unrealized P&L in percent vs average cost basis. */
export function pnlPercent(price: number, avgCost: number): number {
  if (!Number.isFinite(price) || !Number.isFinite(avgCost) || avgCost <= 0) return 0
  return ((price - avgCost) / avgCost) * 100
}

/** Unrealized P&L in currency units. */
export function pnlUsd(price: number, avgCost: number, shares: number): number {
  return (price - avgCost) * shares
}

export function marketValue(price: number, shares: number): number {
  return price * shares
}

export function costValue(avgCost: number, shares: number): number {
  return avgCost * shares
}

/** Price at which a ±percent band from cost basis triggers. */
export function triggerPrice(avgCost: number, percent: number): number {
  return Math.round(avgCost * (1 + percent / 100) * 1e8) / 1e8
}

/** Has the current price breached the band? */
export function isBreached(price: number, avgCost: number, percent: number): boolean {
  const t = triggerPrice(avgCost, percent)
  return percent >= 0 ? price >= t - 1e-9 : price <= t + 1e-9
}

export interface DistanceToTrigger {
  /** Absolute price gap between current price and trigger (always >= 0 when not breached). */
  priceGap: number
  /** Percent move of the CURRENT price still needed to reach the trigger (signed toward the trigger). */
  pctFromPrice: number
  /** Percentage-point gap between current P&L% and the band. */
  pctPoints: number
  breached: boolean
}

export function distanceToTrigger(price: number, avgCost: number, percent: number): DistanceToTrigger {
  const t = triggerPrice(avgCost, percent)
  const breached = isBreached(price, avgCost, percent)
  const priceGap = Math.abs(t - price)
  const pctFromPrice = price > 0 ? ((t - price) / price) * 100 : 0
  const pctPoints = percent - pnlPercent(price, avgCost)
  return { priceGap, pctFromPrice: breached ? 0 : pctFromPrice, pctPoints: breached ? 0 : pctPoints, breached }
}

/** Progress (0..1) from cost basis toward the band, clamped. */
export function progressToBand(price: number, avgCost: number, percent: number): number {
  if (percent === 0) return 1
  const p = pnlPercent(price, avgCost) / percent
  return Math.max(0, Math.min(1, p))
}

export function defaultBands(idPrefix = 'b'): AlertBand[] {
  return [
    { id: idPrefix + '-tp', percent: 15, enabled: true, label: 'Take-profit' },
    { id: idPrefix + '-sl', percent: -8, enabled: true, label: 'Stop-loss' },
  ]
}

export function formatMoney(n: number, currency = 'USD'): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency, minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n)
}

export function formatPct(n: number, digits = 2, signed = true): string {
  const s = n.toFixed(digits)
  return (signed && n > 0 ? '+' : '') + s + '%'
}

export function formatShares(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(4).replace(/0+$/, '').replace(/\.$/, '')
}

import type { AlertBand, AlertEvent, FiredState, Position } from '../types'
import { bandKind, isBreached, pnlPercent, pnlUsd, triggerPrice } from './calc'

export interface BandStatus {
  band: AlertBand
  kind: 'take_profit' | 'stop_loss'
  triggerPrice: number
  breached: boolean
}

export interface PositionEvaluation {
  positionId: string
  ticker: string
  price: number
  pnlPct: number
  pnlUsd: number
  bands: BandStatus[]
}

export function firedKey(positionId: string, bandId: string): string {
  return positionId + ':' + bandId
}

/** Evaluate one position against its bands at a given price (no side effects). */
export function evaluatePosition(position: Position, price: number): PositionEvaluation {
  return {
    positionId: position.id,
    ticker: position.ticker,
    price,
    pnlPct: pnlPercent(price, position.avgCost),
    pnlUsd: pnlUsd(price, position.avgCost, position.shares),
    bands: position.bands.map((band) => ({
      band,
      kind: bandKind(band.percent),
      triggerPrice: triggerPrice(position.avgCost, band.percent),
      breached: band.enabled && isBreached(price, position.avgCost, band.percent),
    })),
  }
}

export interface RunOptions {
  now?: Date
  simulated?: boolean
}

export interface RunResult {
  events: AlertEvent[]
  /** Bands that are breached but were already fired (duplicate suppression). */
  suppressed: Array<{ positionId: string; bandId: string; ticker: string }>
  fired: FiredState
  evaluations: PositionEvaluation[]
}

/**
 * Pure alert check engine.
 * - Fires an event for every enabled band that is breached and not already in `fired`.
 * - Suppresses duplicates while the band remains breached.
 * - Re-arms a band (clears it from `fired`) once price moves back inside the band, so a later
 *   re-cross fires again.
 * - Drops fired entries for positions/bands that no longer exist.
 */
export function runAlertCheck(
  positions: Position[],
  prices: Record<string, number>,
  fired: FiredState,
  opts: RunOptions = {},
): RunResult {
  const now = (opts.now ?? new Date()).toISOString()
  const nextFired: FiredState = {}
  const events: AlertEvent[] = []
  const suppressed: RunResult['suppressed'] = []
  const evaluations: PositionEvaluation[] = []

  for (const position of positions) {
    const override = position.priceOverride
    const price = override != null && Number.isFinite(override) ? override : prices[position.id]
    if (price == null || !Number.isFinite(price)) {
      // No quote: keep existing fired state for this position untouched.
      for (const band of position.bands) {
        const k = firedKey(position.id, band.id)
        if (fired[k]) nextFired[k] = fired[k]
      }
      continue
    }
    const ev = evaluatePosition(position, price)
    evaluations.push(ev)
    for (const status of ev.bands) {
      const k = firedKey(position.id, status.band.id)
      if (!status.band.enabled) continue
      if (!status.breached) continue // re-armed (or never fired)
      if (fired[k]) {
        nextFired[k] = fired[k]
        suppressed.push({ positionId: position.id, bandId: status.band.id, ticker: position.ticker })
        continue
      }
      nextFired[k] = now
      events.push({
        id: k + '@' + now,
        positionId: position.id,
        ticker: position.ticker,
        bandId: status.band.id,
        bandPercent: status.band.percent,
        kind: status.kind,
        triggerPrice: status.triggerPrice,
        price,
        avgCost: position.avgCost,
        shares: position.shares,
        pnlPct: ev.pnlPct,
        pnlUsd: ev.pnlUsd,
        broker: position.broker,
        firedAt: now,
        simulated: !!opts.simulated,
      })
    }
  }
  return { events, suppressed, fired: nextFired, evaluations }
}

/** Simulate a price move: returns new price after applying a percent change. */
export function simulatePrice(price: number, movePct: number): number {
  return Math.round(price * (1 + movePct / 100) * 10000) / 10000
}

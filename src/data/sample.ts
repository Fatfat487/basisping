import type { Position } from '../types'
import { DEMO_PRICES } from '../services/quotes'

export const SAMPLE_LABEL = 'Sample data — illustrative demo prices, not live quotes'

export function samplePortfolio(now = new Date()): Position[] {
  const createdAt = now.toISOString()
  const mk = (id: string, ticker: string, shares: number, avgCost: number, broker: string, bands: Array<[number, string?]>): Position => ({
    id, ticker, shares, avgCost, broker, createdAt, priceOverride: null,
    bands: bands.map(([percent, label], i) => ({ id: id + '-b' + i, percent, enabled: true, label })),
  })
  return [
    mk('s-aapl', 'AAPL', 25, 198.2, 'Moomoo', [[15], [30], [-8]]),
    mk('s-nvda', 'NVDA', 40, 121.55, 'Moomoo', [[15], [-8], [-15]]),
    mk('s-tsla', 'TSLA', 12, 265.3, 'Robinhood', [[15], [-8]]),
    mk('s-voo', 'VOO', 8, 512.4, 'Robinhood', [[20], [-10]]),
    mk('s-msft', 'MSFT', 6, 388.7, 'IBKR', [[10], [25], [-5], [-12]]),
    mk('s-jnj', 'JNJ', 22, 158.9, 'IBKR', [[12], [-6]]),
  ]
}

export function samplePrices(): Record<string, number> {
  return { ...DEMO_PRICES }
}

import type { Quote, QuoteProvider } from './types'

/** Deterministic demo prices for well-known tickers (illustrative, not live). */
export const DEMO_PRICES: Record<string, number> = {
  AAPL: 231.4, NVDA: 138.1, TSLA: 248.9, MSFT: 426.85, AMD: 132.8, VOO: 640.05, SCHD: 27.55,
  GOOGL: 171.2, 'BRK B': 455.8, JNJ: 151.25, KO: 63.1, SPY: 604.2, QQQ: 531.6, AMZN: 219.3,
  META: 612.45, '00700.HK': 412.6,
}

function hash(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) }
  return (h >>> 0) / 4294967295
}

export class MockQuoteProvider implements QuoteProvider {
  readonly id = 'mock'
  readonly name = 'Mock (demo prices)'
  readonly simulated = true
  private overrides = new Map<string, number>()

  private readonly bases: Record<string, number>
  private readonly latencyMs: number
  constructor(bases: Record<string, number> = {}, latencyMs = 0) {
    this.bases = bases
    this.latencyMs = latencyMs
  }

  /** Override a ticker's demo price (e.g. from CSV market price or tests). */
  setBase(ticker: string, price: number) { this.bases[ticker.toUpperCase()] = price }

  setOverride(ticker: string, price: number | null) {
    if (price == null) this.overrides.delete(ticker.toUpperCase())
    else this.overrides.set(ticker.toUpperCase(), price)
  }

  priceFor(ticker: string): number {
    const t = ticker.toUpperCase()
    const o = this.overrides.get(t)
    if (o != null) return o
    if (this.bases[t] != null) return this.bases[t]
    if (DEMO_PRICES[t] != null) return DEMO_PRICES[t]
    return Math.round((20 + hash(t) * 380) * 100) / 100
  }

  async getQuotes(tickers: string[]): Promise<Record<string, Quote>> {
    if (this.latencyMs) await new Promise((r) => setTimeout(r, this.latencyMs))
    const asOf = new Date().toISOString()
    const out: Record<string, Quote> = {}
    for (const t of tickers) {
      const key = t.toUpperCase()
      out[key] = { ticker: key, price: this.priceFor(key), asOf, source: this.id, simulated: true, currency: key.endsWith('.HK') ? 'HKD' : 'USD' }
    }
    return out
  }
}

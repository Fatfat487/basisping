import type { Quote, QuoteProvider } from './types'

export interface HttpQuoteProviderConfig {
  /** Base URL of a commercially-licensed quote API (or a thin proxy that holds the API key). */
  baseUrl: string
  /** Optional API key. Never ship secret keys in a static bundle — use a serverless proxy instead. */
  apiKey?: string
  /** Build the request URL for a batch of tickers. Default: `${baseUrl}?symbols=A,B`. */
  buildUrl?: (baseUrl: string, tickers: string[]) => string
  /** Map the provider's JSON response to { TICKER: price }. Default handles { quotes: [{ symbol, price }] } and { AAPL: 123 }. */
  parseResponse?: (json: unknown) => Record<string, number>
  fetchImpl?: typeof fetch
}

export function defaultParseResponse(json: unknown): Record<string, number> {
  const out: Record<string, number> = {}
  if (json && typeof json === 'object') {
    const obj = json as Record<string, unknown>
    if (Array.isArray(obj.quotes)) {
      for (const q of obj.quotes as Array<Record<string, unknown>>) {
        const sym = String(q.symbol ?? q.ticker ?? '').toUpperCase()
        const px = Number(q.price ?? q.last ?? q.close)
        if (sym && Number.isFinite(px)) out[sym] = px
      }
    } else {
      for (const [k, v] of Object.entries(obj)) {
        const px = typeof v === 'number' ? v : typeof v === 'object' && v ? Number((v as Record<string, unknown>).price) : Number(v)
        if (Number.isFinite(px)) out[k.toUpperCase()] = px
      }
    }
  }
  return out
}

/**
 * Slot for a real market-data provider. Not wired to any vendor yet; configure via env:
 *   VITE_QUOTE_API_URL, VITE_QUOTE_PROVIDER=http
 */
export class HttpQuoteProvider implements QuoteProvider {
  readonly id = 'http'
  readonly simulated = false
  readonly name: string
  private readonly config: HttpQuoteProviderConfig

  constructor(config: HttpQuoteProviderConfig, name = 'HTTP quote API') {
    this.config = config
    this.name = name
  }

  get configured(): boolean {
    return !!this.config.baseUrl
  }

  async getQuotes(tickers: string[]): Promise<Record<string, Quote>> {
    if (!this.configured) throw new Error('HttpQuoteProvider: baseUrl is not configured')
    const url = this.config.buildUrl
      ? this.config.buildUrl(this.config.baseUrl, tickers)
      : this.config.baseUrl + (this.config.baseUrl.includes('?') ? '&' : '?') + 'symbols=' + encodeURIComponent(tickers.join(','))
    const headers: Record<string, string> = { accept: 'application/json' }
    if (this.config.apiKey) headers.authorization = 'Bearer ' + this.config.apiKey
    const res = await (this.config.fetchImpl ?? fetch)(url, { headers })
    if (!res.ok) throw new Error('Quote API error: HTTP ' + res.status)
    const prices = (this.config.parseResponse ?? defaultParseResponse)(await res.json())
    const asOf = new Date().toISOString()
    const out: Record<string, Quote> = {}
    for (const [t, price] of Object.entries(prices)) out[t] = { ticker: t, price, asOf, source: this.id, simulated: false }
    return out
  }
}

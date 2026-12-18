export interface Quote {
  ticker: string
  price: number
  currency?: string
  asOf: string
  source: string
  /** True when the price is synthetic demo data, not a live market quote. */
  simulated: boolean
}

export interface QuoteProvider {
  readonly id: string
  readonly name: string
  readonly simulated: boolean
  getQuotes(tickers: string[]): Promise<Record<string, Quote>>
}

import { HttpQuoteProvider } from './HttpQuoteProvider'
import { MockQuoteProvider } from './MockQuoteProvider'
import type { QuoteProvider } from './types'

export * from './types'
export { MockQuoteProvider, DEMO_PRICES } from './MockQuoteProvider'
export { HttpQuoteProvider } from './HttpQuoteProvider'

export const mockQuoteProvider = new MockQuoteProvider()

export const httpQuoteProvider = new HttpQuoteProvider({
  baseUrl: (import.meta.env?.VITE_QUOTE_API_URL as string | undefined) ?? '',
})

/** Pick the provider from env (VITE_QUOTE_PROVIDER=http) — falls back to mock when HTTP is unconfigured. */
export function getQuoteProvider(id?: 'mock' | 'http'): QuoteProvider {
  const want = id ?? ((import.meta.env?.VITE_QUOTE_PROVIDER as string | undefined) === 'http' ? 'http' : 'mock')
  if (want === 'http' && httpQuoteProvider.configured) return httpQuoteProvider
  return mockQuoteProvider
}

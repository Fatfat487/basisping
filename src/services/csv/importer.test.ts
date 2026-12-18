import { describe, expect, it } from 'vitest'
import { mergeLots, normalizeTicker, parseBrokerCsv, parseCsvText, parseNumber } from './importer'
import { SAMPLE_CSVS } from './samples'

describe('csv primitives', () => {
  it('parses quoted fields, escaped quotes and CRLF', () => {
    const rows = parseCsvText('a,b\r\n"x, y","he said ""hi"""\r\n\r\n1,2')
    expect(rows).toEqual([['a', 'b'], ['x, y', 'he said "hi"'], ['1', '2']])
  })
  it('supports tab and semicolon delimiters and BOM', () => {
    expect(parseCsvText('\uFEFFticker;shares;cost_basis\nAAPL;1;2')).toEqual([['ticker', 'shares', 'cost_basis'], ['AAPL', '1', '2']])
    expect(parseCsvText('ticker\tshares\tcost_basis\nAAPL\t1\t2')[1]).toEqual(['AAPL', '1', '2'])
  })
  it('parses money strings', () => {
    expect(parseNumber('$1,234.50')).toBe(1234.5)
    expect(parseNumber('(12.5)')).toBe(-12.5)
    expect(parseNumber('-3')).toBe(-3)
    expect(parseNumber('--')).toBeNull()
    expect(parseNumber('abc')).toBeNull()
  })
  it('normalizes Moomoo market-prefixed tickers', () => {
    expect(normalizeTicker('US.AAPL')).toBe('AAPL')
    expect(normalizeTicker('HK.00700')).toBe('00700.HK')
    expect(normalizeTicker('aapl.us')).toBe('AAPL')
  })
})

describe('broker CSV auto-mapping', () => {
  it('maps Moomoo exports', () => {
    const r = parseBrokerCsv(SAMPLE_CSVS.moomoo.csv)
    expect(r.format).toBe('moomoo')
    expect(r.mapping).toMatchObject({ ticker: 'Code', shares: 'Qty', cost: 'Average Cost', costIsTotal: false })
    expect(r.rows.map((x) => [x.ticker, x.shares, x.avgCost])).toEqual([
      ['AAPL', 25, 198.2], ['NVDA', 40, 121.55], ['00700.HK', 200, 355], ['TSLA', 12, 265.3],
    ])
    expect(r.rows[0].broker).toBe('Moomoo')
    expect(r.rows[0].price).toBe(231.4)
  })
  it('maps Robinhood exports', () => {
    const r = parseBrokerCsv(SAMPLE_CSVS.robinhood.csv)
    expect(r.format).toBe('robinhood')
    expect(r.mapping).toMatchObject({ ticker: 'Symbol', shares: 'Quantity', cost: 'Average Cost' })
    expect(r.rows).toHaveLength(4)
    expect(r.rows[0]).toMatchObject({ ticker: 'VOO', shares: 8, avgCost: 462.15, broker: 'Robinhood' })
  })
  it('maps IBKR activity statements (preamble + section markers) using per-share Cost Price', () => {
    const r = parseBrokerCsv(SAMPLE_CSVS.ibkr.csv)
    expect(r.format).toBe('ibkr')
    expect(r.mapping).toMatchObject({ ticker: 'Symbol', shares: 'Quantity', cost: 'Cost Price', costIsTotal: false })
    expect(r.rows.map((x) => x.ticker)).toEqual(['GOOGL', 'BRK B', 'JNJ', 'KO'])
    expect(r.rows[0]).toMatchObject({ shares: 18, avgCost: 152.35, broker: 'IBKR', price: 171.2 })
  })
  it('maps IBKR when only total Cost Basis is present (divides by quantity)', () => {
    const csv = 'Symbol,Quantity,Cost Basis,Close Price\nAAPL,10,"2,000.00",210\nMSFT,4,1600,420'
    const r = parseBrokerCsv(csv)
    expect(r.format).toBe('ibkr')
    expect(r.mapping.costIsTotal).toBe(true)
    expect(r.rows.map((x) => x.avgCost)).toEqual([200, 400])
  })
  it('maps generic ticker,shares,cost_basis', () => {
    const r = parseBrokerCsv(SAMPLE_CSVS.generic.csv)
    expect(r.format).toBe('generic')
    expect(r.rows.map((x) => [x.ticker, x.shares, x.avgCost])).toEqual([['SPY', 5, 512.3], ['QQQ', 10, 438.75], ['AMZN', 14, 176.4], ['META', 3, 505.1]])
    expect(r.rows[0].broker).toBeUndefined()
  })
  it('accepts header variants', () => {
    const r = parseBrokerCsv('Ticker,Shares,Avg Cost\nbrk.b,2,400')
    expect(r.rows[0]).toMatchObject({ ticker: 'BRK.B', shares: 2, avgCost: 400 })
  })
  it('skips invalid rows with reasons and ignores totals', () => {
    const r = parseBrokerCsv('ticker,shares,cost_basis\nAAPL,10,100\nBAD,0,100\nNOCOST,5,\n,5,10\nTSLA,-2,250\nTotal,,')
    expect(r.rows.map((x) => x.ticker)).toEqual(['AAPL', 'TSLA'])
    expect(r.rows[1].shares).toBe(2)
    expect(r.rows[1].warnings[0]).toMatch(/Short/)
    expect(r.skipped.map((s) => s.reason)).toEqual(['Invalid or zero shares', 'Invalid cost basis', 'Missing ticker'])
  })
  it('returns no rows when required columns are missing', () => {
    const r = parseBrokerCsv('foo,bar\n1,2')
    expect(r.format).toBe('unknown')
    expect(r.rows).toHaveLength(0)
  })
  it('merges duplicate lots with weighted-average cost', () => {
    const merged = mergeLots([
      { ticker: 'AAPL', shares: 10, avgCost: 100 },
      { ticker: 'AAPL', shares: 30, avgCost: 120 },
      { ticker: 'AAPL', shares: 5, avgCost: 90, broker: 'IBKR' },
    ])
    expect(merged).toHaveLength(2)
    expect(merged[0]).toMatchObject({ shares: 40, avgCost: 115 })
  })
})

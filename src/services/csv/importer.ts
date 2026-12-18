export type CsvFormat = 'moomoo' | 'robinhood' | 'ibkr' | 'generic' | 'unknown'

export interface ParsedRow {
  line: number
  ticker: string
  shares: number
  avgCost: number
  broker?: string
  price?: number
  warnings: string[]
}

export interface SkippedRow {
  line: number
  reason: string
  raw: string[]
}

export interface CsvParseResult {
  format: CsvFormat
  headers: string[]
  mapping: { ticker?: string; shares?: string; cost?: string; price?: string; costIsTotal: boolean }
  rows: ParsedRow[]
  skipped: SkippedRow[]
}

/** RFC-4180-ish CSV parser: handles quotes, escaped quotes, CRLF, BOM, and comma/tab/semicolon delimiters. */
export function parseCsvText(text: string): string[][] {
  const src = text.replace(/^\uFEFF/, '')
  const firstLine = src.split(/\r?\n/, 1)[0] ?? ''
  const counts: Record<string, number> = { ',': 0, '\t': 0, ';': 0 }
  for (const ch of firstLine) if (ch in counts) counts[ch]++
  const delim = (Object.entries(counts).sort((a, b) => b[1] - a[1])[0] ?? [','])[0]
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let inQuotes = false
  for (let i = 0; i < src.length; i++) {
    const c = src[i]
    if (inQuotes) {
      if (c === '"') {
        if (src[i + 1] === '"') { field += '"'; i++ } else inQuotes = false
      } else field += c
    } else if (c === '"') inQuotes = true
    else if (c === delim) { row.push(field); field = '' }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++
      row.push(field); field = ''
      if (row.some((f) => f.trim() !== '')) rows.push(row)
      row = []
    } else field += c
  }
  row.push(field)
  if (row.some((f) => f.trim() !== '')) rows.push(row)
  return rows.map((r) => r.map((f) => f.trim()))
}

const norm = (h: string) => h.toLowerCase().replace(/^\uFEFF/, '').replace(/[\s_\-./()%$#]+/g, '')

const TICKER_ALIASES = ['symbol', 'ticker', 'code', 'stockcode', 'instrument', 'contract', 'security', 'stocksymbol']
const SHARES_ALIASES = ['shares', 'quantity', 'qty', 'position', 'units', 'holdingquantity', 'sharequantity', 'noofshares']
// Per-share cost columns (preferred)
const UNIT_COST_ALIASES = ['costprice', 'avgcost', 'averagecost', 'costbasis', 'averageprice', 'avgprice', 'avgcostbasis', 'averagecostbasis', 'unitcost', 'costbasispershare', 'avgcostprice', 'purchaseprice']
// IBKR "Cost Basis" is TOTAL cost; handled separately when broker detected as IBKR or when no per-share column exists and header is "costbasis" with IBKR markers.

export function parseNumber(raw: string | undefined): number | null {
  if (raw == null) return null
  let s = raw.trim()
  if (!s || s === '--' || s === '-') return null
  let neg = false
  if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1) }
  s = s.replace(/[,$€£¥\s]/g, '').replace(/^(USD|HKD|SGD|AUD|CAD)/i, '')
  if (s.startsWith('-')) { neg = true; s = s.slice(1) }
  if (s.startsWith('+')) s = s.slice(1)
  if (!/^\d*\.?\d+(e[+-]?\d+)?$/i.test(s)) return null
  const n = Number(s)
  return neg ? -n : n
}

function findCol(headers: string[], aliases: string[]): number {
  const n = headers.map(norm)
  for (const a of aliases) {
    const i = n.indexOf(a)
    if (i >= 0) return i
  }
  return -1
}

export function detectFormat(headers: string[], allRows: string[][] = []): CsvFormat {
  const n = headers.map(norm)
  const has = (...xs: string[]) => xs.some((x) => n.includes(x))
  // IBKR activity statements / flex: "Cost Price" or "Cost Basis" with "Symbol", often "Close Price", "Currency", "Asset Category"
  const ibkrMarkerRows = allRows.some((r) => /^(open positions|positions)$/i.test(r[0] ?? '') && /^(header|data)$/i.test(r[1] ?? ''))
  if (ibkrMarkerRows) return 'ibkr'
  if (has('costprice') && has('symbol')) return 'ibkr'
  if (has('costbasis') && has('symbol') && has('closeprice', 'assetcategory', 'costbasisprice', 'unrealizedpl', 'multiplier')) return 'ibkr'
  // Moomoo: "Code" / "Symbol", "Qty", "Average Cost"/"Cost Price"... Moomoo uses "Qty", "Market Price", "Today's P/L", "Diluted Cost"
  if (has('qty') || has('dilutedcost') || has('todayspl', 'todaypl') || (has('code') && has('averagecost', 'cost'))) return 'moomoo'
  // Robinhood: Symbol, Name, Quantity, Average Cost, Equity, Percent Change, Type
  if (has('symbol') && has('quantity') && has('averagecost') && has('equity', 'percentchange', 'type')) return 'robinhood'
  if (has('ticker', 'symbol', 'code') && has('shares', 'quantity', 'qty') && has('costbasis', 'avgcost', 'averagecost', 'averageprice', 'costprice')) return 'generic'
  return 'unknown'
}

const BROKER_LABEL: Record<CsvFormat, string | undefined> = {
  moomoo: 'Moomoo', robinhood: 'Robinhood', ibkr: 'IBKR', generic: undefined, unknown: undefined,
}

/** Normalize tickers: Moomoo "US.AAPL" / "HK.00700" -> "AAPL" / "00700.HK"; strip exchange suffixes like "AAPL.US". */
export function normalizeTicker(raw: string): string {
  let t = raw.trim().toUpperCase()
  const m = /^(US|HK|SG|AU|JP|SH|SZ|CA|MY)\.(.+)$/.exec(t)
  if (m) {
    t = m[2]
    if (m[1] !== 'US') t = t + '.' + m[1]
  } else {
    t = t.replace(/\.(US)$/, '')
  }
  return t
}

export function parseBrokerCsv(text: string): CsvParseResult {
  const table = parseCsvText(text)
  const empty: CsvParseResult = { format: 'unknown', headers: [], mapping: { costIsTotal: false }, rows: [], skipped: [] }
  if (table.length === 0) return empty

  // Find header row (skip IBKR statement preamble rows).
  let headerIdx = -1
  for (let i = 0; i < Math.min(table.length, 50); i++) {
    const r = table[i]
    const n = r.map(norm)
    if (r[0] && /^(open positions|positions)$/i.test(r[0]) && /^header$/i.test(r[1] ?? '')) {
      // IBKR: columns start at index 2
      headerIdx = i
      break
    }
    const hasTicker = n.some((h) => TICKER_ALIASES.includes(h))
    const hasShares = n.some((h) => SHARES_ALIASES.includes(h))
    if (hasTicker && hasShares) { headerIdx = i; break }
  }
  if (headerIdx < 0) return { ...empty, headers: table[0] }

  const headerRow = table[headerIdx]
  const isIbkrStatement = /^(open positions|positions)$/i.test(headerRow[0] ?? '') && /^header$/i.test(headerRow[1] ?? '')
  const offset = isIbkrStatement ? 2 : 0
  const headers = headerRow.slice(offset)
  const format = isIbkrStatement ? 'ibkr' : detectFormat(headers, table)

  const ti = findCol(headers, TICKER_ALIASES)
  const si = findCol(headers, SHARES_ALIASES)
  let ci = findCol(headers, UNIT_COST_ALIASES)
  // Moomoo sometimes labels average cost simply "Cost"
  if (ci < 0) ci = findCol(headers, ['cost', 'costbasisprice'])
  const pi = findCol(headers, ['marketprice', 'currentprice', 'lastprice', 'closeprice', 'price', 'last', 'nominalprice'])

  // Determine whether cost column is a TOTAL cost.
  let costIsTotal = false
  if (ci >= 0) {
    const h = norm(headers[ci])
    if (h === 'costbasis' && format === 'ibkr' && !headers.map(norm).includes('costprice')) costIsTotal = true
    if (['totalcost', 'costbasistotal'].includes(h)) costIsTotal = true
  }

  const result: CsvParseResult = {
    format,
    headers,
    mapping: {
      ticker: ti >= 0 ? headers[ti] : undefined,
      shares: si >= 0 ? headers[si] : undefined,
      cost: ci >= 0 ? headers[ci] : undefined,
      price: pi >= 0 ? headers[pi] : undefined,
      costIsTotal,
    },
    rows: [],
    skipped: [],
  }
  if (ti < 0 || si < 0 || ci < 0) return result

  for (let i = headerIdx + 1; i < table.length; i++) {
    const full = table[i]
    const line = i + 1
    if (isIbkrStatement) {
      if (!/^(open positions|positions)$/i.test(full[0] ?? '') || !/^data$/i.test(full[1] ?? '')) continue
      if (/^total$/i.test(full[2] ?? '')) continue
    }
    const r = full.slice(offset)
    if (/^(total|subtotal)$/i.test(r[0] ?? '') || /^total$/i.test(r[ti] ?? '')) continue
    if (!isIbkrStatement && /^summary$/i.test(r[0] ?? '')) continue
    const rawTicker = r[ti] ?? ''
    if (!rawTicker) { result.skipped.push({ line, reason: 'Missing ticker', raw: r }); continue }
    const sharesRaw = parseNumber(r[si])
    const costRaw = parseNumber(r[ci])
    if (sharesRaw == null || sharesRaw === 0) { result.skipped.push({ line, reason: 'Invalid or zero shares', raw: r }); continue }
    if (costRaw == null) { result.skipped.push({ line, reason: 'Invalid cost basis', raw: r }); continue }
    const warnings: string[] = []
    let shares = sharesRaw
    if (shares < 0) { warnings.push('Short position: stored as absolute share count'); shares = Math.abs(shares) }
    let avgCost = costIsTotal ? Math.abs(costRaw) / shares : Math.abs(costRaw)
    if (avgCost <= 0) { result.skipped.push({ line, reason: 'Cost basis must be > 0', raw: r }); continue }
    avgCost = Math.round(avgCost * 1e6) / 1e6
    const priceN = pi >= 0 ? parseNumber(r[pi]) : null
    result.rows.push({
      line,
      ticker: normalizeTicker(rawTicker),
      shares,
      avgCost,
      broker: BROKER_LABEL[format],
      price: priceN != null && priceN > 0 ? priceN : undefined,
      warnings,
    })
  }
  return result
}

/** Merge imported rows into existing positions by ticker+broker: combines shares with weighted-average cost. */
export function mergeLots<T extends { ticker: string; shares: number; avgCost: number; broker?: string }>(lots: T[]): T[] {
  const out: T[] = []
  const idx = new Map<string, number>()
  for (const lot of lots) {
    const key = lot.ticker + '|' + (lot.broker ?? '')
    const at = idx.get(key)
    if (at == null) { idx.set(key, out.length); out.push({ ...lot }); continue }
    const prev = out[at]
    const shares = prev.shares + lot.shares
    const avgCost = shares > 0 ? (prev.shares * prev.avgCost + lot.shares * lot.avgCost) / shares : prev.avgCost
    out[at] = { ...prev, shares, avgCost: Math.round(avgCost * 1e6) / 1e6 }
  }
  return out
}

import type { AlertBand, AppState, Position } from '../../types'
import { emptyState } from './types'

export const BACKUP_FORMAT = 'basisping-backup'

export interface BackupFile {
  format: typeof BACKUP_FORMAT
  version: 1
  exportedAt: string
  state: AppState
}

export function exportStateToJson(state: AppState, now = new Date()): string {
  const file: BackupFile = { format: BACKUP_FORMAT, version: 1, exportedAt: now.toISOString(), state }
  return JSON.stringify(file, null, 2)
}

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

function validateBand(b: unknown): AlertBand | null {
  if (!b || typeof b !== 'object') return null
  const o = b as Record<string, unknown>
  if (typeof o.id !== 'string' || !isNum(o.percent)) return null
  return { id: o.id, percent: o.percent, enabled: o.enabled !== false, label: typeof o.label === 'string' ? o.label : undefined }
}

function validatePosition(p: unknown): Position | null {
  if (!p || typeof p !== 'object') return null
  const o = p as Record<string, unknown>
  if (typeof o.id !== 'string' || typeof o.ticker !== 'string' || !o.ticker.trim()) return null
  if (!isNum(o.shares) || o.shares <= 0 || !isNum(o.avgCost) || o.avgCost <= 0) return null
  const bands = Array.isArray(o.bands) ? o.bands.map(validateBand).filter((b): b is AlertBand => !!b) : []
  return {
    id: o.id,
    ticker: o.ticker.toUpperCase(),
    shares: o.shares,
    avgCost: o.avgCost,
    broker: typeof o.broker === 'string' && o.broker ? o.broker : undefined,
    bands,
    priceOverride: isNum(o.priceOverride) && o.priceOverride > 0 ? o.priceOverride : null,
    createdAt: typeof o.createdAt === 'string' ? o.createdAt : new Date().toISOString(),
  }
}

export type ImportResult = { ok: true; state: AppState; warnings: string[] } | { ok: false; error: string }

/** Parse and validate a backup. Accepts the wrapped backup format or a bare AppState. */
export function importStateFromJson(json: string): ImportResult {
  let parsed: unknown
  try { parsed = JSON.parse(json) } catch { return { ok: false, error: 'File is not valid JSON.' } }
  if (!parsed || typeof parsed !== 'object') return { ok: false, error: 'Backup must be a JSON object.' }
  const root = parsed as Record<string, unknown>
  const rawState = (root.format === BACKUP_FORMAT ? root.state : root) as Record<string, unknown> | undefined
  if (!rawState || typeof rawState !== 'object' || !Array.isArray(rawState.positions)) {
    return { ok: false, error: 'Not a BasisPing backup (missing positions array).' }
  }
  const warnings: string[] = []
  const positions: Position[] = []
  rawState.positions.forEach((p, i) => {
    const v = validatePosition(p)
    if (v) positions.push(v)
    else warnings.push('Skipped invalid position #' + (i + 1))
  })
  const base = emptyState()
  const fired: Record<string, string> = {}
  if (rawState.fired && typeof rawState.fired === 'object') {
    for (const [k, v] of Object.entries(rawState.fired as Record<string, unknown>)) if (typeof v === 'string') fired[k] = v
  }
  const history = Array.isArray(rawState.history) ? (rawState.history.filter((h) => h && typeof h === 'object' && typeof (h as Record<string, unknown>).id === 'string') as AppState['history']) : []
  const s = (rawState.settings ?? {}) as Record<string, unknown>
  const waitlist = Array.isArray(rawState.waitlist) ? (rawState.waitlist.filter((w) => w && typeof (w as Record<string, unknown>).email === 'string') as AppState['waitlist']) : []
  return {
    ok: true,
    warnings,
    state: {
      version: 1,
      positions,
      fired,
      history,
      waitlist,
      settings: {
        plan: s.plan === 'pro' ? 'pro' : 'free',
        quoteProvider: s.quoteProvider === 'http' ? 'http' : 'mock',
        checkFrequency: s.checkFrequency === 'realtime' ? 'realtime' : base.settings.checkFrequency,
      },
    },
  }
}

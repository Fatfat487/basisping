import { useMemo, useRef, useState } from 'react'
import type { Position } from '../types'
import { mergeLots, parseBrokerCsv } from '../services/csv/importer'
import { SAMPLE_CSVS } from '../services/csv/samples'
import { mockQuoteProvider } from '../services/quotes'
import { defaultBands } from '../engine/calc'
import { uid } from '../lib/id'
import { Badge, Button, Card } from './ui'

const FORMAT_LABEL: Record<string, string> = { moomoo: 'Moomoo', robinhood: 'Robinhood', ibkr: 'IBKR', generic: 'Generic', unknown: 'Unrecognized' }

export function CsvImport({ onImport, locked }: { onImport: (positions: Position[]) => void; locked: boolean }) {
  const [text, setText] = useState('')
  const [fileName, setFileName] = useState('')
  const [merge, setMerge] = useState(true)
  const fileRef = useRef<HTMLInputElement>(null)
  const parsed = useMemo(() => (text.trim() ? parseBrokerCsv(text) : null), [text])

  const onFile = async (f: File | undefined) => {
    if (!f) return
    setFileName(f.name)
    setText(await f.text())
  }

  const doImport = () => {
    if (!parsed) return
    const rows = merge ? mergeLots(parsed.rows) : parsed.rows
    const positions: Position[] = rows.map((r) => {
      const id = uid('p')
      if (r.price) mockQuoteProvider.setBase(r.ticker, r.price)
      return { id, ticker: r.ticker, shares: r.shares, avgCost: r.avgCost, broker: r.broker, bands: defaultBands(id), priceOverride: null, createdAt: new Date().toISOString() }
    })
    onImport(positions)
    setText('')
    setFileName('')
  }

  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Broker CSV import</h3>
          <p className="text-xs text-slate-500">Auto-maps Moomoo, Robinhood, IBKR and generic <code>ticker,shares,cost_basis</code> exports.</p>
        </div>
        {locked && <Badge tone="amber">Pro feature · demo unlocked in MVP</Badge>}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <input ref={fileRef} type="file" accept=".csv,text/csv,text/plain" className="hidden" onChange={(e) => void onFile(e.target.files?.[0])} />
        <Button size="sm" onClick={() => fileRef.current?.click()}>Upload CSV</Button>
        {fileName && <span className="text-xs text-slate-500">{fileName}</span>}
        <span className="ml-auto text-xs text-slate-400">Try a sample:</span>
        {(Object.keys(SAMPLE_CSVS) as Array<keyof typeof SAMPLE_CSVS>).map((k) => (
          <Button key={k} size="sm" variant="ghost" className="border border-slate-200" onClick={() => { setText(SAMPLE_CSVS[k].csv); setFileName(SAMPLE_CSVS[k].label + ' sample') }}>{SAMPLE_CSVS[k].label}</Button>
        ))}
      </div>
      <textarea
        value={text}
        onChange={(e) => { setText(e.target.value); setFileName('') }}
        placeholder="…or paste CSV here"
        spellCheck={false}
        className="mt-3 h-24 w-full rounded-lg border border-slate-300 p-2 font-mono text-xs outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
      />
      {parsed && (
        <div className="mt-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Badge tone={parsed.format === 'unknown' ? 'rose' : 'sky'}>Detected: {FORMAT_LABEL[parsed.format]}</Badge>
            <span className="text-slate-500 num">
              ticker ← <b>{parsed.mapping.ticker ?? '—'}</b> · shares ← <b>{parsed.mapping.shares ?? '—'}</b> · cost ← <b>{parsed.mapping.cost ?? '—'}</b>
              {parsed.mapping.costIsTotal ? ' (total ÷ shares)' : ''}
            </span>
          </div>
          {parsed.rows.length > 0 ? (
            <div className="mt-2 max-h-48 overflow-auto rounded-lg border border-slate-200">
              <table className="w-full text-left text-xs num">
                <thead className="bg-slate-50 text-slate-500"><tr><th className="px-2 py-1.5">Ticker</th><th className="px-2 py-1.5 text-right">Shares</th><th className="px-2 py-1.5 text-right">Avg cost</th><th className="px-2 py-1.5">Broker</th><th className="px-2 py-1.5">Notes</th></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {parsed.rows.map((r, i) => (
                    <tr key={i}><td className="px-2 py-1.5 font-medium">{r.ticker}</td><td className="px-2 py-1.5 text-right">{r.shares}</td><td className="px-2 py-1.5 text-right">{r.avgCost.toFixed(2)}</td><td className="px-2 py-1.5">{r.broker ?? '—'}</td><td className="px-2 py-1.5 text-amber-700">{r.warnings.join('; ')}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="mt-2 text-xs text-rose-600">No positions found. Expected columns like Symbol/Quantity/Average Cost or ticker,shares,cost_basis.</p>
          )}
          {parsed.skipped.length > 0 && <p className="mt-1 text-xs text-amber-700">{parsed.skipped.length} row(s) skipped: {parsed.skipped.map((s) => 'line ' + s.line + ' (' + s.reason + ')').join(', ')}</p>}
          <div className="mt-3 flex items-center justify-between">
            <label className="flex items-center gap-1.5 text-xs text-slate-600"><input type="checkbox" checked={merge} onChange={(e) => setMerge(e.target.checked)} /> Merge duplicate lots (weighted avg cost)</label>
            <Button size="sm" variant="primary" disabled={!parsed.rows.length} onClick={doImport}>Import {(merge ? mergeLots(parsed.rows) : parsed.rows).length} position(s)</Button>
          </div>
        </div>
      )}
    </Card>
  )
}

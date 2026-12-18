import { useState } from 'react'
import type { AlertBand, Position } from '../types'
import { bandKind, distanceToTrigger, formatMoney, formatPct, formatShares, pnlPercent, pnlUsd, progressToBand, triggerPrice } from '../engine/calc'
import { firedKey } from '../engine/alerts'
import { uid } from '../lib/id'
import { Badge, Button, pnlClass } from './ui'

function BandChip({ position, band, price, fired, onChange, onRemove }: { position: Position; band: AlertBand; price: number | undefined; fired: boolean; onChange: (b: AlertBand) => void; onRemove: () => void }) {
  const [editing, setEditing] = useState(false)
  const [val, setVal] = useState(String(band.percent))
  const kind = bandKind(band.percent)
  const trig = triggerPrice(position.avgCost, band.percent)
  const d = price != null ? distanceToTrigger(price, position.avgCost, band.percent) : null
  const prog = price != null ? progressToBand(price, position.avgCost, band.percent) : 0
  const tone = kind === 'take_profit' ? 'emerald' : 'rose'
  const commit = () => {
    const n = Number(val)
    if (Number.isFinite(n) && n !== 0) onChange({ ...band, percent: n })
    setEditing(false)
  }
  return (
    <div className={'min-w-[150px] rounded-lg border px-2.5 py-1.5 text-xs num ' + (!band.enabled ? 'opacity-50 ' : '') + (d?.breached ? (kind === 'take_profit' ? 'border-emerald-300 bg-emerald-50' : 'border-rose-300 bg-rose-50') : 'border-slate-200 bg-white')}>
      <div className="flex items-center justify-between gap-2">
        {editing ? (
          <input autoFocus className="w-16 rounded border border-slate-300 px-1 text-xs" value={val} onChange={(e) => setVal(e.target.value)} onBlur={commit} onKeyDown={(e) => { if (e.key === 'Enter') commit(); if (e.key === 'Escape') setEditing(false) }} />
        ) : (
          <button className={'cursor-pointer font-semibold ' + (kind === 'take_profit' ? 'text-emerald-700' : 'text-rose-700')} title="Click to edit band %" onClick={() => { setVal(String(band.percent)); setEditing(true) }}>
            {kind === 'take_profit' ? 'TP' : 'SL'} {formatPct(band.percent, band.percent % 1 ? 1 : 0)}
          </button>
        )}
        <span className="text-slate-700">{formatMoney(trig)}</span>
      </div>
      <div className="mt-1 h-1 overflow-hidden rounded-full bg-slate-100">
        <div className={'h-full ' + (tone === 'emerald' ? 'bg-emerald-500' : 'bg-rose-500')} style={{ width: prog * 100 + '%' }} />
      </div>
      <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500">
        <span>{d == null ? 'no price' : d.breached ? (fired ? 'Triggered · alerted' : 'Triggered') : formatPct(Math.abs(d.pctFromPrice)) + ' away'}</span>
        <span className="flex gap-1">
          <button className="cursor-pointer hover:text-slate-900" title={band.enabled ? 'Disable band' : 'Enable band'} onClick={() => onChange({ ...band, enabled: !band.enabled })}>{band.enabled ? '◉' : '○'}</button>
          <button className="cursor-pointer hover:text-rose-600" title="Remove band" onClick={onRemove}>×</button>
        </span>
      </div>
    </div>
  )
}

export function PositionsTable({ positions, prices, fired, onEdit, onDelete, onChange }: { positions: Position[]; prices: Record<string, number>; fired: Record<string, string>; onEdit: (p: Position) => void; onDelete: (id: string) => void; onChange: (p: Position) => void }) {
  if (!positions.length) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
        <p className="text-sm font-medium text-slate-800">No positions yet</p>
        <p className="mt-1 text-xs text-slate-500">Add a position manually, import a broker CSV, or load the sample portfolio.</p>
      </div>
    )
  }
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
      <table className="w-full text-sm num">
        <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500">
          <tr>
            <th className="px-3 py-2.5 text-left font-medium">Position</th>
            <th className="px-3 py-2.5 text-right font-medium">Shares</th>
            <th className="px-3 py-2.5 text-right font-medium">Avg cost</th>
            <th className="px-3 py-2.5 text-right font-medium">Price</th>
            <th className="px-3 py-2.5 text-right font-medium">P&amp;L vs cost</th>
            <th className="px-3 py-2.5 text-left font-medium">±% alert rules → trigger price · distance</th>
            <th className="px-3 py-2.5"></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {positions.map((p) => {
            const price = prices[p.id]
            const pct = price != null ? pnlPercent(price, p.avgCost) : null
            const usd = price != null ? pnlUsd(price, p.avgCost, p.shares) : null
            const setBands = (bands: AlertBand[]) => onChange({ ...p, bands })
            return (
              <tr key={p.id} className="align-top">
                <td className="px-3 py-3">
                  <div className="font-semibold text-slate-900">{p.ticker}</div>
                  {p.broker && <div className="mt-0.5"><Badge>{p.broker}</Badge></div>}
                </td>
                <td className="px-3 py-3 text-right">{formatShares(p.shares)}</td>
                <td className="px-3 py-3 text-right">{formatMoney(p.avgCost)}</td>
                <td className="px-3 py-3 text-right">
                  <input
                    type="number" step="any" min="0"
                    className={'w-24 rounded-md border px-2 py-1 text-right text-sm outline-none focus:border-emerald-500 ' + (p.priceOverride != null ? 'border-amber-300 bg-amber-50' : 'border-slate-200')}
                    value={price != null ? price : ''}
                    title={p.priceOverride != null ? 'Manual price override — clear to use provider price' : 'Provider price — type to override'}
                    onChange={(e) => {
                      const v = e.target.value === '' ? null : Number(e.target.value)
                      onChange({ ...p, priceOverride: v != null && Number.isFinite(v) && v > 0 ? v : null })
                    }}
                  />
                  {p.priceOverride != null && <div className="mt-0.5 text-[10px] text-amber-700">override</div>}
                </td>
                <td className="px-3 py-3 text-right">
                  {pct == null ? '—' : (<><div className={'font-semibold ' + pnlClass(pct)}>{formatPct(pct)}</div><div className={'text-xs ' + pnlClass(usd ?? 0)}>{(usd ?? 0) >= 0 ? '+' : '-'}{formatMoney(Math.abs(usd ?? 0))}</div></>)}
                </td>
                <td className="px-3 py-3">
                  <div className="flex flex-wrap gap-2">
                    {p.bands.map((b) => (
                      <BandChip key={b.id} position={p} band={b} price={price} fired={!!fired[firedKey(p.id, b.id)]} onChange={(nb) => setBands(p.bands.map((x) => (x.id === b.id ? nb : x)))} onRemove={() => setBands(p.bands.filter((x) => x.id !== b.id))} />
                    ))}
                    <button className="cursor-pointer rounded-lg border border-dashed border-slate-300 px-2.5 text-xs text-slate-500 hover:border-emerald-400 hover:text-emerald-700" onClick={() => {
                      const raw = window.prompt('New band as signed % from cost basis (e.g. 25 or -12)', '25')
                      const n = Number(raw)
                      if (raw && Number.isFinite(n) && n !== 0) setBands([...p.bands, { id: uid('b'), percent: n, enabled: true }])
                    }}>+ band</button>
                  </div>
                </td>
                <td className="px-3 py-3 text-right whitespace-nowrap">
                  <Button size="sm" variant="ghost" onClick={() => onEdit(p)}>Edit</Button>
                  <Button size="sm" variant="danger" onClick={() => onDelete(p.id)}>Delete</Button>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

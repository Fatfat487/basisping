import { useMemo, useState } from 'react'
import type { AlertEvent, Position } from '../types'
import { runAlertCheck, simulatePrice } from '../engine/alerts'
import { renderEmailAlert, renderTelegramAlert } from '../engine/delivery'
import { formatMoney, formatPct, pnlPercent } from '../engine/calc'
import { Badge, Button, Card, pnlClass } from './ui'

interface Props {
  positions: Position[]
  prices: Record<string, number>
  fired: Record<string, string>
  history: AlertEvent[]
  onApply: (events: AlertEvent[], fired: Record<string, string>, overrides: Record<string, number>) => void
  onRunCheck: () => { fired: number; suppressed: number }
  onReset: () => void
}

function tgToHtml(text: string) {
  return text.replace(/\n/g, '<br/>')
}

export function AlertSimulator({ positions, prices, fired, history, onApply, onRunCheck, onReset }: Props) {
  const [target, setTarget] = useState<string>('all')
  const [custom, setCustom] = useState('')
  const [lastRun, setLastRun] = useState<string>('')
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const selectedEvent = useMemo(() => history.find((h) => h.id === selectedId) ?? history[0] ?? null, [history, selectedId])

  // Preview fallback: synthesize an example alert for the first position's first band so previews are never empty.
  const previewEvent: AlertEvent | null = useMemo(() => {
    if (selectedEvent) return selectedEvent
    const p = positions[0]
    if (!p) return null
    const band = p.bands.find((b) => b.enabled) ?? { id: 'x', percent: 15, enabled: true }
    const trig = p.avgCost * (1 + band.percent / 100)
    const price = band.percent >= 0 ? trig * 1.002 : trig * 0.998
    return {
      id: 'preview', positionId: p.id, ticker: p.ticker, bandId: band.id, bandPercent: band.percent,
      kind: band.percent >= 0 ? 'take_profit' : 'stop_loss', triggerPrice: trig, price, avgCost: p.avgCost, shares: p.shares,
      pnlPct: pnlPercent(price, p.avgCost), pnlUsd: (price - p.avgCost) * p.shares, broker: p.broker, firedAt: new Date().toISOString(), simulated: true,
    }
  }, [selectedEvent, positions])

  const simulate = (movePct: number | null, absolute: number | null) => {
    const overrides: Record<string, number> = {}
    const simPrices: Record<string, number> = {}
    for (const p of positions) {
      if (target !== 'all' && p.id !== target) continue
      const base = prices[p.id]
      if (base == null) continue
      const next = absolute != null ? absolute : simulatePrice(base, movePct ?? 0)
      overrides[p.id] = next
      simPrices[p.id] = next
    }
    const subset = positions.map((p) => (overrides[p.id] != null ? { ...p, priceOverride: overrides[p.id] } : p))
    const scope = target === 'all' ? subset : subset.filter((p) => p.id === target)
    const r = runAlertCheck(scope, prices, fired, { simulated: true })
    // Preserve fired markers for positions outside the simulation scope.
    const scopeKeys = new Set(scope.map((p) => p.id))
    for (const [k, v] of Object.entries(fired)) if (!scopeKeys.has(k.split(':')[0])) r.fired[k] = v
    onApply(r.events, r.fired, overrides)
    const label = absolute != null ? 'price → ' + formatMoney(absolute) : formatPct(movePct ?? 0, 0) + ' move'
    setLastRun('Simulated ' + label + ' on ' + (target === 'all' ? 'all positions' : positions.find((p) => p.id === target)?.ticker ?? '') + ': ' + r.events.length + ' alert(s) fired, ' + r.suppressed.length + ' duplicate(s) suppressed.')
    if (r.events[0]) setSelectedId(r.events[0].id)
  }

  const email = previewEvent ? renderEmailAlert(previewEvent) : null
  const tg = previewEvent ? renderTelegramAlert(previewEvent) : null

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_1fr_1fr]">
      <Card className="p-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900">Test-trigger simulator</h3>
          <Badge tone="amber">Simulated</Badge>
        </div>
        <p className="mt-1 text-xs text-slate-500">Move prices and watch cost-basis bands fire into Alert History. Simulated prices are stored as per-position overrides.</p>
        <label className="mt-3 block text-xs font-medium text-slate-600">Apply to</label>
        <select value={target} onChange={(e) => setTarget(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm">
          <option value="all">All positions</option>
          {positions.map((p) => <option key={p.id} value={p.id}>{p.ticker}{p.broker ? ' · ' + p.broker : ''}</option>)}
        </select>
        <div className="mt-3 grid grid-cols-4 gap-1.5">
          {[-15, -5, 5, 15].map((m) => (
            <Button key={m} size="sm" disabled={!positions.length} className={m < 0 ? 'text-rose-700' : 'text-emerald-700'} onClick={() => simulate(m, null)}>{formatPct(m, 0)}</Button>
          ))}
        </div>
        <div className="mt-2 flex gap-1.5">
          <input type="number" step="any" min="0" value={custom} onChange={(e) => setCustom(e.target.value)} placeholder={target === 'all' ? 'Custom % move' : 'Custom price'} className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-sm num outline-none focus:border-emerald-500" />
          <Button size="sm" variant="dark" disabled={!positions.length || !custom || !Number.isFinite(Number(custom))} onClick={() => (target === 'all' ? simulate(Number(custom), null) : simulate(null, Number(custom)))}>Apply</Button>
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5 border-t border-slate-100 pt-3">
          <Button size="sm" variant="primary" disabled={!positions.length} onClick={() => { const r = onRunCheck(); setLastRun('Alert check: ' + r.fired + ' alert(s) fired, ' + r.suppressed + ' duplicate(s) suppressed.') }}>Run alert check</Button>
          <Button size="sm" variant="ghost" onClick={onReset}>Reset overrides &amp; history</Button>
        </div>
        {lastRun && <p className="mt-2 rounded-md bg-slate-50 p-2 text-xs text-slate-700 num">{lastRun}</p>}
      </Card>

      <Card className="p-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900">Delivery preview</h3>
          <Badge tone="sky">Email + Telegram</Badge>
        </div>
        {!previewEvent && <p className="mt-3 text-xs text-slate-500">Add positions to preview alert messages.</p>}
        {previewEvent && !selectedEvent && <p className="mt-2 text-[11px] text-slate-400">Example preview — run the simulator to preview a real fired alert.</p>}
        {email && (
<>
          <div className="mt-3 mb-1 text-[11px] font-medium uppercase tracking-wide text-slate-400">Email</div>
          <div className="overflow-hidden rounded-lg border border-slate-200 text-xs">
            <div className="space-y-0.5 border-b border-slate-200 bg-slate-50 px-3 py-2 text-slate-600">
              <div><span className="text-slate-400">From:</span> {email.from}</div>
              <div><span className="text-slate-400">Subject:</span> <b className="text-slate-800">{email.subject}</b></div>
            </div>
            <div className="p-3" dangerouslySetInnerHTML={{ __html: email.html }} />
          </div>
          </>
        )}
        {tg && (
<>
          <div className="mt-3 mb-1 text-[11px] font-medium uppercase tracking-wide text-slate-400">Telegram</div>
          <div className="rounded-lg bg-[#d7e8d3] p-3">
            <div className="ml-auto max-w-[95%] rounded-xl rounded-tr-sm bg-white px-3 py-2 text-xs leading-relaxed text-slate-800 shadow-sm" dangerouslySetInnerHTML={{ __html: tgToHtml(tg.text) }} />
            <div className="mt-1 text-right text-[10px] text-slate-500">BasisPing bot · parse_mode={tg.parseMode}</div>
          </div>
          </>
        )}
      </Card>

      <Card className="p-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900">Alert history</h3>
          <span className="text-xs text-slate-400 num">{history.length} event(s)</span>
        </div>
        {history.length === 0 ? (
          <p className="mt-3 text-xs text-slate-500">No alerts yet. Run a check or simulate a move.</p>
        ) : (
          <ul className="mt-2 max-h-80 divide-y divide-slate-100 overflow-auto">
            {history.map((h) => (
              <li key={h.id}>
                <button onClick={() => setSelectedId(h.id)} className={'w-full cursor-pointer rounded-md px-2 py-2 text-left text-xs hover:bg-slate-50 ' + (selectedEvent?.id === h.id ? 'bg-slate-50 ring-1 ring-slate-200' : '')}>
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-900">{h.ticker} <span className={h.kind === 'take_profit' ? 'text-emerald-700' : 'text-rose-700'}>{h.kind === 'take_profit' ? 'TP' : 'SL'} {formatPct(h.bandPercent, h.bandPercent % 1 ? 1 : 0)}</span></span>
                    {h.simulated && <Badge tone="amber">sim</Badge>}
                  </div>
                  <div className="mt-0.5 flex justify-between text-slate-500 num">
                    <span>{formatMoney(h.price)} vs trigger {formatMoney(h.triggerPrice)}</span>
                    <span className={pnlClass(h.pnlPct)}>{formatPct(h.pnlPct)}</span>
                  </div>
                  <div className="text-[10px] text-slate-400">{new Date(h.firedAt).toLocaleString()}</div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}

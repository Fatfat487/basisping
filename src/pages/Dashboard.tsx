import { useRef, useState } from 'react'
import type { AlertEvent, Position } from '../types'
import { FREE_POSITION_LIMIT } from '../types'
import type { AppStore } from '../state/useAppState'
import { hrefFor, navigate } from '../lib/router'
import { formatMoney, formatPct, pnlPercent, pnlUsd } from '../engine/calc'
import { SAMPLE_LABEL } from '../data/sample'
import { PositionForm } from '../components/PositionForm'
import { CsvImport } from '../components/CsvImport'
import { PositionsTable } from '../components/PositionsTable'
import { AlertSimulator } from '../components/AlertSimulator'
import { WaitlistModal } from './Landing'
import { Badge, Button, Card, Logo, pnlClass } from '../components/ui'

export function Dashboard({ store }: { store: AppStore }) {
  const { state, prices } = store
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Position | null>(null)
  const [notice, setNotice] = useState('')
  const [waitlist, setWaitlist] = useState(false)
  const [showImport, setShowImport] = useState(false)
  const jsonRef = useRef<HTMLInputElement>(null)
  const isFree = state.settings.plan === 'free'

  const totals = state.positions.reduce((acc, p) => {
    const price = prices[p.id]
    acc.cost += p.avgCost * p.shares
    if (price != null) { acc.value += price * p.shares; acc.pnl += pnlUsd(price, p.avgCost, p.shares) }
    return acc
  }, { cost: 0, value: 0, pnl: 0 })
  const totalPct = totals.cost ? (totals.pnl / totals.cost) * 100 : 0
  const triggered = state.positions.reduce((n, p) => n + p.bands.filter((b) => b.enabled && prices[p.id] != null && ((b.percent >= 0 && prices[p.id] >= p.avgCost * (1 + b.percent / 100)) || (b.percent < 0 && prices[p.id] <= p.avgCost * (1 + b.percent / 100)))).length, 0)
  void pnlPercent

  const flash = (m: string) => { setNotice(m); window.setTimeout(() => setNotice(''), 5000) }

  const downloadJson = () => {
    const blob = new Blob([store.exportJson()], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = 'basisping-backup-' + new Date().toISOString().slice(0, 10) + '.json'
    a.click()
    URL.revokeObjectURL(a.href)
  }

  const onImportPositions = (positions: Position[]) => {
    const r = store.addPositions(positions)
    flash('Imported ' + r.added + ' position(s)' + (r.blocked ? ' · ' + r.blocked + ' blocked by Free plan limit (' + FREE_POSITION_LIMIT + '). Upgrade to Pro for unlimited.' : ''))

  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-3 px-5 py-3">
          <div className="flex items-center gap-4">
            <a href={hrefFor("/")} onClick={(e) => { e.preventDefault(); navigate('/') }}><Logo /></a>
            <span className="hidden text-sm text-slate-400 md:inline">/ Dashboard</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="sky">{store.quoteSource}</Badge>
            <div className="flex rounded-lg border border-slate-200 p-0.5 text-xs" title="Plan (MVP toggle for testing limits)">
              <button className={'cursor-pointer rounded-md px-2 py-1 ' + (isFree ? 'bg-slate-900 text-white' : 'text-slate-600')} onClick={() => store.setPlan('free')}>Free</button>
              <button className={'cursor-pointer rounded-md px-2 py-1 ' + (!isFree ? 'bg-emerald-600 text-white' : 'text-slate-600')} onClick={() => store.setPlan('pro')}>Pro</button>
            </div>
            <Button size="sm" onClick={downloadJson}>Export JSON</Button>
            <input ref={jsonRef} type="file" accept="application/json,.json" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) { const r = store.importJson(await f.text()); flash(r.message) } e.target.value = '' }} />
            <Button size="sm" onClick={() => jsonRef.current?.click()}>Import JSON</Button>
            <Button size="sm" variant="ghost" onClick={() => navigate('/')}>← Landing</Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1400px] space-y-5 px-5 py-5">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ['Positions', String(state.positions.length) + (isFree ? ' / ' + FREE_POSITION_LIMIT : ''), 'text-slate-900'],
            ['Cost basis', formatMoney(totals.cost), 'text-slate-900'],
            ['Market value', formatMoney(totals.value), 'text-slate-900'],
            ['Unrealized P&L', (totals.pnl >= 0 ? '+' : '-') + formatMoney(Math.abs(totals.pnl)) + ' (' + formatPct(totalPct) + ')', pnlClass(totals.pnl)],
          ].map(([k, v, c]) => (
            <Card key={k} className="px-4 py-3"><div className="text-xs text-slate-500">{k}</div><div className={'mt-0.5 text-xl font-semibold num ' + c}>{v}</div></Card>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="primary" onClick={() => { setEditing(null); setFormOpen(true) }} disabled={store.positionLimitReached} title={store.positionLimitReached ? 'Free plan limit reached' : ''}>+ Add position</Button>
          <Button onClick={() => setShowImport((v) => !v)}>Import broker CSV</Button>
          <Button onClick={() => { store.loadSample(); if (isFree) store.setPlan('pro'); flash('Loaded sample portfolio (sample data).') }}>Load Sample Portfolio</Button>
          <Badge tone="amber">{SAMPLE_LABEL}</Badge>
          {state.positions.length > 0 && <Button variant="ghost" onClick={() => { if (window.confirm('Clear all positions and alert history?')) store.clearAll() }}>Clear all</Button>}
          <span className="ml-auto text-xs text-slate-500 num">{triggered} band(s) currently triggered · {state.history.length} alert(s) logged</span>
        </div>
        {store.positionLimitReached && isFree && (
          <div className="flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
            <span>Free plan limit: {FREE_POSITION_LIMIT} positions. Pro ($12/mo) unlocks unlimited positions.</span>
            <Button size="sm" variant="dark" onClick={() => setWaitlist(true)}>Upgrade to Pro</Button>
          </div>
        )}
        {notice && <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">{notice}</div>}

        {showImport && <CsvImport onImport={onImportPositions} locked={isFree} />}

        <PositionsTable
          positions={state.positions}
          prices={prices}
          fired={state.fired}
          onEdit={(p) => { setEditing(p); setFormOpen(true) }}
          onDelete={store.deletePosition}
          onChange={store.updatePosition}
        />

        <section id="alerts">
          <AlertSimulator
            positions={state.positions}
            prices={prices}
            fired={state.fired}
            history={state.history}
            onRunCheck={() => { const r = store.runCheck(false); return { fired: r.events.length, suppressed: r.suppressed.length } }}
            onApply={(events: AlertEvent[], fired, overrides) => {
              store.setPositions((prev) => prev.map((p) => (overrides[p.id] != null ? { ...p, priceOverride: overrides[p.id] } : p)))
              store.recordEvents(events, fired)
            }}
            onReset={() => { store.setPositions((prev) => prev.map((p) => ({ ...p, priceOverride: null }))); store.clearHistory() }}
          />
        </section>
        <p className="pb-6 text-center text-xs text-slate-400">Stored locally in your browser · Export JSON for backup · Not investment advice.</p>
      </main>

      <PositionForm
        open={formOpen}
        initial={editing}
        onClose={() => setFormOpen(false)}
        onSave={(p) => {
          if (editing) store.updatePosition(p)
          else { const r = store.addPositions([p]); if (r.blocked) flash('Free plan limit reached.') }
        }}
      />
      <WaitlistModal open={waitlist} onClose={() => setWaitlist(false)} store={store} plan="pro" />
    </div>
  )
}
